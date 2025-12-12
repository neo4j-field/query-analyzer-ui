import { Dispatch, SetStateAction, useEffect, useState } from "react"
import {
  Card,
  CardContent,
  CircularProgress,
  Typography,
  Box,
  Grid,
} from "@mui/material"
import { API_URIS } from "../../util/constants"
import {
  FETCH_ABORT_MSG,
  existsInSession,
  getFromSession,
  fetchAbortWrapper,
  fetchGetUri,
  setInSession,
  convertToDataMap,
} from "../../util/helpers"
import { ChartDataset } from "chart.js"
import { DataGrid, GridEventListener } from "@mui/x-data-grid"
import TimeGraph, { DATASET_BASE } from "./TimeGraph"
import { useChosenDb } from "../App"

const {
  QUERY_ALL_QUERIES_BY_ID,
  QUERY_GET_QUERY_TEXT,
  rootName: SQLITE_ROOT,
} = API_URIS.SQLITE_ROOT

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
  const [queryIdTableData, setQueryIdTableData] = useState<
    Record<string, any>[]
  >([])
  const { chosenDb, triggerRefresh } = useChosenDb()

  useEffect(() => {
    if (existsInSession(QUERY_ALL_QUERIES_BY_ID)) {
      const data = getFromSession(QUERY_ALL_QUERIES_BY_ID)
      setRawData(data)
      processDataForChart(data, queryIdFilter)
      processDataForTable(data)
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
    processDataForTable(result.data)
    setLoadStatus({ ...loadStatus, loading: false, hasError: false })
  }

  const processDataForTable = (data: { headers: string[]; rows: any[] }) => {
    const timestampIdx = data.headers.indexOf("timestampMinute")
    const queryIdIdx = data.headers.indexOf("query_id")
    const executionsIdx = data.headers.indexOf("Executions Per Minute")

    if (timestampIdx === -1 || queryIdIdx === -1 || executionsIdx === -1) {
      setQueryIdTableData([])
      return
    }

    // Aggregate total executions per query_id
    const totalsByQueryId: Record<string, number> = {}
    for (const row of data.rows) {
      const queryId = String(row[queryIdIdx])
      const executions = Number(row[executionsIdx]) || 0
      totalsByQueryId[queryId] = (totalsByQueryId[queryId] || 0) + executions
    }

    // Convert to array and sort by total executions descending
    const tableData = Object.entries(totalsByQueryId)
      .map(([query_id, totalExecutions], index) => ({
        id: index,
        query_id,
        "Total Executions": totalExecutions,
      }))
      .sort((a, b) => b["Total Executions"] - a["Total Executions"])

    setQueryIdTableData(tableData)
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

  const handleRowClick: GridEventListener<"rowClick"> = async (params) => {
    const selectedQueryId = String(params.row.query_id)
    setQueryIdFilter(selectedQueryId)
    if (!openDrawer) setOpenDrawer(true)
    await fetchQueryText(selectedQueryId)
  }

  const fetchQueryText = async (queryId: string) => {
    setLoadingQueryText(true)
    const result = await fetchGetUri(
      `${SQLITE_ROOT}/${QUERY_GET_QUERY_TEXT}/${queryId}?dbname=${chosenDb}`,
    )
    const datamap = convertToDataMap(result.data.headers, result.data.rows)
    setQueryId(queryId)
    setQueryText(datamap[0].query)
    setLoadingQueryText(false)
  }

  return (
    <Box>
      <Typography sx={{ fontWeight: "bold" }} variant={"h5"} gutterBottom>
        Executions Per Minute by Query ID
      </Typography>
      <Grid container spacing={2}>
        {/* TABLE COLUMN */}
        <Grid item xs={12} md={3}>
          <Card sx={CARD_PROPERTY}>
            <CardContent>
              <Typography gutterBottom variant="h6" component="div">
                Query IDs
              </Typography>
              {loadStatus.loading && (
                <Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
                  <CircularProgress />
                </Box>
              )}
              {!loadStatus.loading && loadStatus.hasError && (
                <Typography color="error">Error loading data</Typography>
              )}
              {!loadStatus.loading && !loadStatus.hasError && (
                <DataGrid
                  sx={{ height: 400 }}
                  onRowClick={handleRowClick}
                  rows={queryIdTableData}
                  columns={[
                    {
                      field: "query_id",
                      headerName: "Query ID",
                      flex: 1,
                      sortComparator: (v1, v2) => {
                        const num1 = Number(v1)
                        const num2 = Number(v2)
                        return num1 - num2
                      },
                    },
                    {
                      field: "Total Executions",
                      headerName: "Total Executions",
                      flex: 1,
                      valueFormatter: (x: number) => x.toLocaleString(),
                    },
                  ]}
                  pageSizeOptions={[10, 25, 50, 100]}
                  initialState={{
                    pagination: {
                      paginationModel: { pageSize: 100 },
                    },
                  }}
                />
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* GRAPH COLUMN */}
        <Grid item xs={12} md={6}>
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
                  <Card sx={CARD_PROPERTY}>
                    <CardContent>
                      <Typography color="text.secondary" sx={{ p: 2 }}>
                        No data found for query_id: {queryIdFilter}
                      </Typography>
                    </CardContent>
                  </Card>
                )
              ) : (
                <Card sx={CARD_PROPERTY}>
                  <CardContent>
                    <Typography color="text.secondary" sx={{ p: 2 }}>
                      Click on a row in the table to view the graph
                    </Typography>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </Grid>
      </Grid>
    </Box>
  )
}

