import { Dispatch, SetStateAction, useEffect, useState } from "react"
import {
  Card,
  CardContent,
  CircularProgress,
  Typography,
  Box,
  TextField,
} from "@mui/material"
import { API_URIS } from "../../util/constants"
import {
  FETCH_ABORT_MSG,
  existsInSession,
  getFromSession,
  fetchAbortWrapper,
  fetchGetUri,
  setInSession,
} from "../../util/helpers"
import { ChartDataset } from "chart.js"
import TimeGraph, { DATASET_BASE } from "./TimeGraph"
import { useChosenDb } from "../App"

const { QUERY_ALL_QUERIES_BY_ID, rootName: SQLITE_ROOT } = API_URIS.SQLITE_ROOT

const CARD_PROPERTY = {
  borderRadius: 3,
  boxShadow: 0,
}

interface Props {
  openDrawer: boolean
  setOpenDrawer: Dispatch<SetStateAction<boolean>>
  setQueryText: Dispatch<SetStateAction<string>>
  setQueryId: Dispatch<SetStateAction<string>>
  setLoadingQueryText: Dispatch<SetStateAction<boolean>>
}

export default function QueriesByQueryIdCard({
  openDrawer,
  setOpenDrawer,
  setQueryText,
  setQueryId,
  setLoadingQueryText,
}: Props) {
  const [loadStatus, setLoadStatus] = useState({
    loading: false,
    hasError: false,
  })
  const [queryIdFilter, setQueryIdFilter] = useState<string>("")
  const [rawData, setRawData] = useState<{ headers: string[]; rows: any[] } | null>(null)
  const [chartDataset, setChartDataset] = useState<ChartDataset<"line">[]>([])
  const { chosenDb, triggerRefresh } = useChosenDb()

  useEffect(() => {
    if (existsInSession(QUERY_ALL_QUERIES_BY_ID)) {
      const data = getFromSession(QUERY_ALL_QUERIES_BY_ID)
      setRawData(data)
      processDataForChart(data, queryIdFilter)
    } else {
      return fetchAbortWrapper(fetchData)
    }
  }, [triggerRefresh])

  useEffect(() => {
    if (rawData) {
      processDataForChart(rawData, queryIdFilter)
    }
  }, [queryIdFilter, rawData])

  /****************************************************************************
   ****************************************************************************/
  const fetchData = async (signal: AbortSignal) => {
    setLoadStatus({ ...loadStatus, loading: true, hasError: false })
    const result = await fetchGetUri(
      `${SQLITE_ROOT}/${QUERY_ALL_QUERIES_BY_ID}?dbname=${chosenDb}`,
      signal,
    )

    if (result.hasError) {
      if (result.error !== FETCH_ABORT_MSG) {
        console.error(`Error for fetch: ${result}`)
        setLoadStatus({ ...loadStatus, loading: false, hasError: true })
      }
      return
    }

    setInSession(QUERY_ALL_QUERIES_BY_ID, result.data)
    setRawData(result.data)
    processDataForChart(result.data, queryIdFilter)
    setLoadStatus({ ...loadStatus, loading: false, hasError: false })
  }

  const processDataForChart = (
    data: { headers: string[]; rows: any[] },
    filterQueryId: string,
  ) => {
    if (!filterQueryId.trim()) {
      setChartDataset([])
      return
    }

    // Find indices of columns
    const timestampIdx = data.headers.indexOf("timestampMinute")
    const queryIdIdx = data.headers.indexOf("query_id")
    const executionsIdx = data.headers.indexOf("Executions Per Minute")

    if (timestampIdx === -1 || queryIdIdx === -1 || executionsIdx === -1) {
      setChartDataset([])
      return
    }

    // Filter rows by query_id
    const filteredRows = data.rows.filter((row) => {
      const rowQueryId = String(row[queryIdIdx])
      return rowQueryId === filterQueryId.trim()
    })

    if (filteredRows.length === 0) {
      setChartDataset([])
      return
    }

    // Transform to chart data format
    const chartData = filteredRows.map((row) => ({
      x: row[timestampIdx],
      y: row[executionsIdx],
    }))

    // Create dataset
    const dataset = structuredClone(DATASET_BASE)
    dataset.label = `Query ID: ${filterQueryId}`
    dataset.data = chartData as any
    dataset.borderColor = "rgba(75, 192, 192, 1)"

    setChartDataset([dataset])
  }

  return (
    <Card sx={CARD_PROPERTY}>
      <CardContent>
        <Typography gutterBottom variant="h6" component="div">
          Executions Per Minute by Query ID
        </Typography>
        <Box sx={{ mb: 2 }}>
          <TextField
            label="Query ID"
            value={queryIdFilter}
            onChange={(e) => setQueryIdFilter(e.target.value)}
            placeholder="Enter query_id to filter"
            fullWidth
            variant="outlined"
            size="small"
          />
        </Box>
        {loadStatus.loading && (
          <Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
            <CircularProgress />
          </Box>
        )}
        {!loadStatus.loading && loadStatus.hasError && (
          <Typography color="error">Error loading data</Typography>
        )}
        {!loadStatus.loading && !loadStatus.hasError && (
          <>
            {queryIdFilter.trim() ? (
              chartDataset.length > 0 ? (
                <TimeGraph
                  xLabel="Timestamp"
                  yLabel="Executions Per Minute"
                  graphTitle={`Executions Per Minute for Query ID: ${queryIdFilter}`}
                  chartData={{
                    labels: [],
                    datasets: chartDataset,
                  }}
                />
              ) : (
                <Typography color="text.secondary" sx={{ p: 2 }}>
                  No data found for query_id: {queryIdFilter}
                </Typography>
              )
            ) : (
              <Typography color="text.secondary" sx={{ p: 2 }}>
                Enter a query_id to view the graph
              </Typography>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

