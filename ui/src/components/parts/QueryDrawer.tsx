import {
  Box,
  Typography,
  Toolbar,
  CircularProgress,
  Button,
  Stack,
  Divider,
} from "@mui/material"
import { styled } from "@mui/material/styles"
import Drawer from "@mui/material/Drawer"
import CssBaseline from "@mui/material/CssBaseline"
import CloseIcon from "@mui/icons-material/Close"
import ContentCopyIcon from "@mui/icons-material/ContentCopy"
import { Dispatch, ReactNode, SetStateAction, useEffect, useState } from "react"
import { API_URIS } from "../../util/constants"
import { fetchGetUri, convertToDataMap } from "../../util/helpers"
import { useChosenDb } from "../App"

const DRAWER_WIDTH = 400

const Div = styled("div", { shouldForwardProp: (prop) => prop !== "open" })<{
  open?: boolean
}>(({ theme, open }) => ({
  flexGrow: 1,
  padding: theme.spacing(3),
  transition: theme.transitions.create("margin", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  marginRight: `-${DRAWER_WIDTH}px`,
  ...(open && {
    transition: theme.transitions.create("margin", {
      easing: theme.transitions.easing.easeOut,
      duration: theme.transitions.duration.enteringScreen,
    }),
    marginRight: 0,
  }),
}))

const DrawerHeader = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  padding: theme.spacing(0, 1),
  // necessary for content to be below app bar
  ...theme.mixins.toolbar,
  justifyContent: "flex-start",
}))

interface Props {
  children: ReactNode
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  queryText: string
  queryId: string
  loadingQueryText: boolean
}

const {
  QUERY_GET_QUERY_METADATA,
  QUERY_GET_QUERY_AUTHENTICATED_USERS,
  QUERY_GET_QUERY_EXECUTED_USERS,
  rootName: SQLITE_ROOT,
} = API_URIS.SQLITE_ROOT

export default function QueryDrawer({
  children,
  open,
  setOpen,
  queryText,
  queryId,
  loadingQueryText,
}: Props) {
  const [databaseData, setDatabaseData] = useState<Record<string, any>[]>([])
  const [authenticatedUsersData, setAuthenticatedUsersData] = useState<
    Record<string, any>[]
  >([])
  const [executedUsersData, setExecutedUsersData] = useState<
    Record<string, any>[]
  >([])
  const [loadingMetadata, setLoadingMetadata] = useState(false)
  const { chosenDb } = useChosenDb()

  const toggleDrawer = (b: boolean) => {
    if (b === undefined) setOpen(!open)
    else setOpen(b)
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(queryText)
  }

  useEffect(() => {
    if (queryId && open) {
      fetchMetadata()
    } else {
      setDatabaseData([])
      setAuthenticatedUsersData([])
      setExecutedUsersData([])
    }
  }, [queryId, open])

  const fetchMetadata = async () => {
    if (!queryId) return

    setLoadingMetadata(true)
    try {
      const [dbResult, authResult, execResult] = await Promise.all([
        fetchGetUri(
          `${SQLITE_ROOT}/${QUERY_GET_QUERY_METADATA}?dbname=${chosenDb}&query_id=${queryId}`,
        ),
        fetchGetUri(
          `${SQLITE_ROOT}/${QUERY_GET_QUERY_AUTHENTICATED_USERS}?dbname=${chosenDb}&query_id=${queryId}`,
        ),
        fetchGetUri(
          `${SQLITE_ROOT}/${QUERY_GET_QUERY_EXECUTED_USERS}?dbname=${chosenDb}&query_id=${queryId}`,
        ),
      ])

      if (!dbResult.hasError && dbResult.data) {
        const dbData = convertToDataMap(
          dbResult.data.headers,
          dbResult.data.rows,
        )
        setDatabaseData(dbData)
      }

      if (!authResult.hasError && authResult.data) {
        const authData = convertToDataMap(
          authResult.data.headers,
          authResult.data.rows,
        )
        setAuthenticatedUsersData(authData)
      }

      if (!execResult.hasError && execResult.data) {
        const execData = convertToDataMap(
          execResult.data.headers,
          execResult.data.rows,
        )
        setExecutedUsersData(execData)
      }
    } catch (error) {
      console.error("Error fetching metadata:", error)
    } finally {
      setLoadingMetadata(false)
    }
  }

  return (
    <Box sx={{ display: "flex" }}>
      {/* <CssBaseline /> */}

      <Div open={open}>
        <DrawerHeader />
        {children}
      </Div>

      <Drawer
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
          },
        }}
        variant="persistent"
        anchor="right"
        open={open}
      >
        <CssBaseline />
        <Toolbar />

        {loadingQueryText && <CircularProgress />}
        {!loadingQueryText && (
          <>
            <Stack direction={"row-reverse"}>
              <Button onClick={() => toggleDrawer(false)}>
                <CloseIcon />
              </Button>

              <Button onClick={copyToClipboard}>
                <ContentCopyIcon />
              </Button>
            </Stack>
            <Typography variant="h6">Query Id: {queryId}</Typography>
            <Typography
              sx={{
                fontFamily: "Courier New, Courier, monospace",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                mb: 2,
              }}
            >
              {queryText}
            </Typography>

            <Divider sx={{ my: 2 }} />

            {loadingMetadata && <CircularProgress size={20} />}
            {!loadingMetadata && queryId && (
              <>
                {databaseData.length > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>
                      Database:
                    </Typography>
                    {databaseData.map((row, idx) => (
                      <Typography key={idx} variant="body2" sx={{ ml: 1 }}>
                        {row.database}: {row.percentage?.toFixed(2)}% ({row.count})
                      </Typography>
                    ))}
                  </Box>
                )}

                {authenticatedUsersData.length > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>
                      Authenticated User:
                    </Typography>
                    {authenticatedUsersData.map((row, idx) => (
                      <Typography key={idx} variant="body2" sx={{ ml: 1 }}>
                        {row.authenticatedUser}: {row.percentage?.toFixed(2)}% (
                        {row.count})
                      </Typography>
                    ))}
                  </Box>
                )}

                {executedUsersData.length > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>
                      Executed User:
                    </Typography>
                    {executedUsersData.map((row, idx) => (
                      <Typography key={idx} variant="body2" sx={{ ml: 1 }}>
                        {row.executedUser}: {row.percentage?.toFixed(2)}% (
                        {row.count})
                      </Typography>
                    ))}
                  </Box>
                )}
              </>
            )}
          </>
        )}
      </Drawer>
    </Box>
  )
}
