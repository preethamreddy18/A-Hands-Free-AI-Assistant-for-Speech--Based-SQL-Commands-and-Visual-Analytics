import { Card, Table, Button, ButtonGroup, Form, Badge, InputGroup, Pagination } from "react-bootstrap";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  Area,
  AreaChart,
} from "recharts";
import React, { useState, useEffect, useMemo } from "react";
import { FaSearch, FaSort, FaSortUp, FaSortDown, FaChartBar, FaChartLine, FaChartArea, FaChartPie, FaTable } from "react-icons/fa";

interface DataVisualizerProps {
  data: {
    columns?: string[];
    rows?: Array<Array<string | number | null>>;
    affected_rows?: number;
    message?: string;
    query_type?: string;
  };
}

type ChartType = 'bar' | 'line' | 'area' | 'pie' | 'scatter' | 'table';
type SortDirection = 'asc' | 'desc' | null;

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', 
  '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'
];

const isNumericSeries = (values: Array<string | number | null>): boolean =>
  values.every((value) => {
    if (value === null) {
      return true;
    }
    if (typeof value === "number") {
      return true;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed);
  });

export const DataVisualizer = ({ data }: DataVisualizerProps) => {
  const { columns, rows, message, affected_rows, query_type } = data;
  const [chartType, setChartType] = useState<ChartType>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Reset pagination when data changes
  useEffect(() => {
    setCurrentPage(1);
    setSearchTerm('');
    setSortColumn(null);
    setSortDirection(null);
  }, [data]);

  // Filtered and sorted data
  const filteredAndSortedRows = useMemo(() => {
    if (!rows || !columns) return [];

    let filtered = rows;

    // Apply search filter
    if (searchTerm) {
      filtered = rows.filter(row =>
        row.some(cell =>
          cell?.toString().toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }

    // Apply sorting
    if (sortColumn !== null && sortDirection) {
      const columnIndex = columns.indexOf(sortColumn);
      filtered = [...filtered].sort((a, b) => {
        const aVal = a[columnIndex];
        const bVal = b[columnIndex];

        if (aVal === null) return 1;
        if (bVal === null) return -1;

        const aNum = Number(aVal);
        const bNum = Number(bVal);

        if (!isNaN(aNum) && !isNaN(bNum)) {
          return sortDirection === 'asc' ? aNum - bNum : bNum - aNum;
        }

        const aStr = String(aVal).toLowerCase();
        const bStr = String(bVal).toLowerCase();
        
        if (sortDirection === 'asc') {
          return aStr < bStr ? -1 : aStr > bStr ? 1 : 0;
        } else {
          return aStr > bStr ? -1 : aStr < bStr ? 1 : 0;
        }
      });
    }

    return filtered;
  }, [rows, columns, searchTerm, sortColumn, sortDirection]);

  // Paginated data
  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * rowsPerPage;
    const endIndex = startIndex + rowsPerPage;
    return filteredAndSortedRows.slice(startIndex, endIndex);
  }, [filteredAndSortedRows, currentPage, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedRows.length / rowsPerPage);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortColumn(null);
        setSortDirection(null);
      }
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const getSortIcon = (column: string) => {
    if (sortColumn !== column) return <FaSort className="ms-1" style={{ opacity: 0.3 }} />;
    return sortDirection === 'asc' ? 
      <FaSortUp className="ms-1" style={{ color: '#27e8a7' }} /> : 
      <FaSortDown className="ms-1" style={{ color: '#27e8a7' }} />;
  };

  // Handle write query results (INSERT, UPDATE, DELETE, CREATE, etc.)
  if (message && query_type) {
    return (
      <Card className="border-0 shadow-lg" style={{ 
        background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(16, 185, 129, 0.1) 100%)',
        backdropFilter: "blur(12px)" 
      }}>
        <Card.Body className="text-center py-5">
          <div style={{ fontSize: "4rem", marginBottom: "1.5rem" }}>
            {query_type === "CREATE" ? "🏗️" : 
             query_type === "INSERT" ? "➕" :
             query_type === "UPDATE" ? "✏️" :
             query_type === "DELETE" ? "🗑️" :
             query_type === "DROP" ? "💥" :
             query_type === "ALTER" ? "🔧" : 
             query_type === "TRUNCATE" ? "🗑️" : "✅"}
          </div>
          <h4 className="mb-3" style={{ color: "#10b981", fontWeight: 700 }}>
            {message}
          </h4>
          {affected_rows !== undefined && affected_rows >= 0 && (
            <Badge bg="primary" className="py-2 px-3" style={{ fontSize: "1rem" }}>
              <strong>{affected_rows}</strong> row{affected_rows !== 1 ? 's' : ''} affected
            </Badge>
          )}
        </Card.Body>
      </Card>
    );
  }

  if (!columns || !rows || !columns.length || !rows.length) {
    return (
      <Card className="bg-transparent border-0 shadow-lg" style={{ backdropFilter: "blur(12px)" }}>
        <Card.Body className="text-center py-5" style={{ color: "#b0b8d0" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>📊</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.5rem" }}>
            No Data Yet
          </div>
          <div style={{ fontSize: "0.9rem", opacity: 0.8 }}>
            Ask a question to see insights appear here
          </div>
        </Card.Body>
      </Card>
    );
  }

  if (columns.length === 1 && rows.length === 1) {
    return (
      <Card className="bg-transparent border-0 shadow-lg" style={{ backdropFilter: "blur(12px)" }}>
        <Card.Body className="d-flex flex-column justify-content-center align-items-center py-5">
          <div 
            className="text-uppercase mb-2" 
            style={{ 
              color: "#c0c8e0",
              fontSize: "0.9rem",
              letterSpacing: "0.05em"
            }}
          >
            {columns[0]}
          </div>
          <div style={{ fontSize: "3rem", fontWeight: 700, color: "#ffffff" }}>
            {rows[0][0]}
          </div>
        </Card.Body>
      </Card>
    );
  }

  if (columns && rows && columns.length && rows.length) {
    const isSuitableForChart = columns.length >= 2 && rows.length > 1;
    const hasNumericColumn = columns.some((_: string, idx: number) => isNumericSeries(rows.map((row: Array<string | number | null>) => row[idx])));
    
    if (isSuitableForChart && hasNumericColumn) {
      // Prepare chart data
      const numericColumns = columns.filter((_: string, idx: number) => isNumericSeries(rows.map((row: Array<string | number | null>) => row[idx])));
      const categoricalColumns = columns.filter((_: string, idx: number) => !isNumericSeries(rows.map((row: Array<string | number | null>) => row[idx])));
      
      const chartData = rows.map((row: Array<string | number | null>) => {
        const obj: any = {};
        columns.forEach((col: string, idx: number) => {
          obj[col] = row[idx];
        });
        return obj;
      });

      const renderChart = () => {
        switch (chartType) {
          case 'bar':
            return (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.15)" />
                  <XAxis 
                    dataKey={columns[0]} 
                    stroke="rgba(255,255,255,0.7)" 
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }} 
                  />
                  <YAxis 
                    stroke="rgba(255,255,255,0.7)" 
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }} 
                  />
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: "rgba(15,23,42,0.95)", 
                      border: "1px solid rgba(59,130,246,0.5)",
                      borderRadius: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                    }}
                    labelStyle={{ color: "#ffffff", fontWeight: 600 }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: "20px" }}
                    iconType="circle"
                  />
                  {numericColumns.map((col: string, idx: number) => (
                    <Bar 
                      key={col} 
                      dataKey={col} 
                      fill={COLORS[idx % COLORS.length]} 
                      radius={[6, 6, 0, 0]}
                      animationDuration={800}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            );
          case 'line':
            return (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.15)" />
                  <XAxis 
                    dataKey={columns[0]} 
                    stroke="rgba(255,255,255,0.7)" 
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }} 
                  />
                  <YAxis 
                    stroke="rgba(255,255,255,0.7)" 
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }} 
                  />
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: "rgba(15,23,42,0.95)", 
                      border: "1px solid rgba(59,130,246,0.5)",
                      borderRadius: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                    }}
                    labelStyle={{ color: "#ffffff", fontWeight: 600 }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: "20px" }}
                    iconType="circle"
                  />
                  {numericColumns.map((col: string, idx: number) => (
                    <Line 
                      key={col} 
                      type="monotone" 
                      dataKey={col} 
                      stroke={COLORS[idx % COLORS.length]} 
                      strokeWidth={3}
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                      animationDuration={800}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            );
          case 'area':
            return (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.15)" />
                  <XAxis 
                    dataKey={columns[0]} 
                    stroke="rgba(255,255,255,0.7)" 
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }} 
                  />
                  <YAxis 
                    stroke="rgba(255,255,255,0.7)" 
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }} 
                  />
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: "rgba(15,23,42,0.95)", 
                      border: "1px solid rgba(59,130,246,0.5)",
                      borderRadius: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                    }}
                    labelStyle={{ color: "#ffffff", fontWeight: 600 }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: "20px" }}
                    iconType="circle"
                  />
                  {numericColumns.map((col: string, idx: number) => (
                    <Area 
                      key={col} 
                      type="monotone" 
                      dataKey={col} 
                      stackId="1" 
                      stroke={COLORS[idx % COLORS.length]} 
                      fill={COLORS[idx % COLORS.length]}
                      fillOpacity={0.6}
                      animationDuration={800}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            );
          case 'pie':
            if (numericColumns.length >= 1 && categoricalColumns.length >= 1) {
              const pieData = chartData.map((item: any) => ({
                name: String(item[categoricalColumns[0]]),
                value: Number(item[numericColumns[0]]),
              }));
              return (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={true}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                      outerRadius={120}
                      fill="#8884d8"
                      dataKey="value"
                      animationDuration={800}
                    >
                      {pieData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ 
                        backgroundColor: "rgba(15,23,42,0.95)", 
                        border: "1px solid rgba(59,130,246,0.5)",
                        borderRadius: "8px"
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              );
            }
            return (
              <div className="text-center py-5" style={{ color: "#b0b8d0" }}>
                <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>📊</div>
                <div>Pie chart requires at least one categorical and one numeric column</div>
              </div>
            );
          case 'scatter':
            if (numericColumns.length >= 2) {
              return (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.15)" />
                    <XAxis 
                      dataKey={numericColumns[0]} 
                      stroke="rgba(255,255,255,0.7)" 
                      tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }}
                      name={numericColumns[0]}
                    />
                    <YAxis 
                      dataKey={numericColumns[1]} 
                      stroke="rgba(255,255,255,0.7)" 
                      tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }}
                      name={numericColumns[1]}
                    />
                    <Tooltip
                      contentStyle={{ 
                        backgroundColor: "rgba(15,23,42,0.95)", 
                        border: "1px solid rgba(59,130,246,0.5)",
                        borderRadius: "8px"
                      }}
                      labelStyle={{ color: "#ffffff", fontWeight: 600 }}
                      cursor={{ strokeDasharray: '3 3' }}
                    />
                    <Legend />
                    <Scatter 
                      name={`${numericColumns[0]} vs ${numericColumns[1]}`}
                      dataKey={numericColumns[1]} 
                      fill="#3b82f6"
                      animationDuration={800}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              );
            }
            return (
              <div className="text-center py-5" style={{ color: "#b0b8d0" }}>
                <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>📊</div>
                <div>Scatter plot requires at least two numeric columns</div>
              </div>
            );
          default:
            return null;
        }
      };

      return (
        <Card className="border-0 shadow-lg" style={{ 
          background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.95) 100%)',
          backdropFilter: "blur(12px)" 
        }}>
          <Card.Header className="border-0 bg-transparent">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 py-2">
              <div>
                <h5 className="mb-1" style={{ color: "#10b981", fontWeight: 700 }}>
                  📊 Query Results
                </h5>
                <div className="d-flex gap-3">
                  <Badge bg="primary" className="py-1 px-2">
                    {filteredAndSortedRows.length} row{filteredAndSortedRows.length !== 1 ? 's' : ''}
                  </Badge>
                  <Badge bg="secondary" className="py-1 px-2">
                    {columns.length} column{columns.length !== 1 ? 's' : ''}
                  </Badge>
                  {searchTerm && (
                    <Badge bg="info" className="py-1 px-2">
                      Filtered from {rows.length} row{rows.length !== 1 ? 's' : ''}
                    </Badge>
                  )}
                </div>
              </div>
              <ButtonGroup size="sm">
                <Button 
                  variant={chartType === 'table' ? 'primary' : 'outline-primary'} 
                  onClick={() => setChartType('table')}
                  title="Table View"
                >
                  <FaTable /> Table
                </Button>
                <Button 
                  variant={chartType === 'bar' ? 'primary' : 'outline-primary'} 
                  onClick={() => setChartType('bar')}
                  disabled={!hasNumericColumn}
                  title="Bar Chart"
                >
                  <FaChartBar /> Bar
                </Button>
                <Button 
                  variant={chartType === 'line' ? 'primary' : 'outline-primary'} 
                  onClick={() => setChartType('line')}
                  disabled={!hasNumericColumn}
                  title="Line Chart"
                >
                  <FaChartLine /> Line
                </Button>
                <Button 
                  variant={chartType === 'area' ? 'primary' : 'outline-primary'} 
                  onClick={() => setChartType('area')}
                  disabled={!hasNumericColumn}
                  title="Area Chart"
                >
                  <FaChartArea /> Area
                </Button>
                <Button 
                  variant={chartType === 'pie' ? 'primary' : 'outline-primary'} 
                  onClick={() => setChartType('pie')}
                  disabled={!hasNumericColumn}
                  title="Pie Chart"
                >
                  <FaChartPie /> Pie
                </Button>
                <Button 
                  variant={chartType === 'scatter' ? 'primary' : 'outline-primary'} 
                  onClick={() => setChartType('scatter')}
                  disabled={!hasNumericColumn}
                  title="Scatter Plot"
                >
                  📈 Scatter
                </Button>
              </ButtonGroup>
            </div>
          </Card.Header>
          <Card.Body className="p-0">
            {chartType === 'table' ? (
              <>
                {/* Search and pagination controls */}
                <div className="px-3 pt-3 pb-2 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3">
                  <InputGroup style={{ maxWidth: '400px' }}>
                    <InputGroup.Text className="bg-dark border-secondary">
                      <FaSearch style={{ color: '#6b7280' }} />
                    </InputGroup.Text>
                    <Form.Control
                      type="text"
                      placeholder="Search in results..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="bg-dark text-light border-secondary"
                      style={{ borderLeft: 'none' }}
                    />
                  </InputGroup>
                  <div className="d-flex align-items-center gap-2">
                    <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>Rows per page:</span>
                    <Form.Select
                      size="sm"
                      value={rowsPerPage}
                      onChange={(e) => {
                        setRowsPerPage(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="bg-dark text-light border-secondary"
                      style={{ width: 'auto' }}
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </Form.Select>
                  </div>
                </div>

                {/* Table */}
                <div style={{ maxHeight: "500px", overflowY: "auto", overflowX: "auto" }}>
                  <Table hover striped variant="dark" className="mb-0">
                    <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#1e293b' }}>
                      <tr>
                        {columns.map((column) => (
                          <th 
                            key={column} 
                            className="text-uppercase"
                            style={{ 
                              color: "#3b82f6", 
                              fontSize: "0.75rem", 
                              letterSpacing: "0.05em",
                              fontWeight: 700,
                              cursor: 'pointer',
                              userSelect: 'none',
                              padding: '12px 16px'
                            }}
                            onClick={() => handleSort(column)}
                          >
                            <div className="d-flex align-items-center justify-content-between">
                              {column}
                              {getSortIcon(column)}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedRows.length > 0 ? (
                        paginatedRows.map((row, rowIndex) => (
                          <tr key={rowIndex} style={{ transition: 'background-color 0.2s' }}>
                            {row.map((cell, cellIndex) => (
                              <td 
                                key={`${rowIndex}-${cellIndex}`} 
                                style={{ 
                                  color: "#e5e7eb",
                                  padding: '12px 16px',
                                  fontSize: '0.875rem'
                                }}
                              >
                                {cell === null || cell === undefined ? (
                                  <span style={{ color: '#6b7280', fontStyle: 'italic' }}>NULL</span>
                                ) : typeof cell === 'number' ? (
                                  <span style={{ color: '#10b981' }}>{cell}</span>
                                ) : (
                                  cell
                                )}
                              </td>
                            ))}
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={columns.length} className="text-center py-5" style={{ color: '#9ca3af' }}>
                            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</div>
                            No results found for "{searchTerm}"
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="px-3 py-3 d-flex justify-content-between align-items-center border-top border-secondary">
                    <div style={{ color: '#9ca3af', fontSize: '0.875rem' }}>
                      Showing {(currentPage - 1) * rowsPerPage + 1} to {Math.min(currentPage * rowsPerPage, filteredAndSortedRows.length)} of {filteredAndSortedRows.length} rows
                    </div>
                    <Pagination className="mb-0">
                      <Pagination.First 
                        onClick={() => setCurrentPage(1)} 
                        disabled={currentPage === 1}
                      />
                      <Pagination.Prev 
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} 
                        disabled={currentPage === 1}
                      />
                      
                      {[...Array(Math.min(5, totalPages))].map((_, idx) => {
                        let pageNum: number;
                        if (totalPages <= 5) {
                          pageNum = idx + 1;
                        } else if (currentPage <= 3) {
                          pageNum = idx + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + idx;
                        } else {
                          pageNum = currentPage - 2 + idx;
                        }
                        
                        return (
                          <Pagination.Item
                            key={pageNum}
                            active={pageNum === currentPage}
                            onClick={() => setCurrentPage(pageNum)}
                          >
                            {pageNum}
                          </Pagination.Item>
                        );
                      })}
                      
                      <Pagination.Next 
                        onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))} 
                        disabled={currentPage === totalPages}
                      />
                      <Pagination.Last 
                        onClick={() => setCurrentPage(totalPages)} 
                        disabled={currentPage === totalPages}
                      />
                    </Pagination>
                  </div>
                )}
              </>
            ) : (
              <div style={{ height: "500px", padding: "20px" }}>
                {renderChart()}
              </div>
            )}
          </Card.Body>
        </Card>
      );
    }
  }

  // Fallback table rendering for data without charts
  return (
    <Card className="border-0 shadow-lg" style={{ 
      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.95) 100%)',
      backdropFilter: "blur(12px)" 
    }}>
      <Card.Header className="border-0 bg-transparent">
        <div className="d-flex justify-content-between align-items-center py-2">
          <div>
            <h5 className="mb-1" style={{ color: "#10b981", fontWeight: 700 }}>
              📊 Query Results
            </h5>
            <div className="d-flex gap-2">
              <Badge bg="primary" className="py-1 px-2">
                {rows.length} row{rows.length !== 1 ? 's' : ''}
              </Badge>
              <Badge bg="secondary" className="py-1 px-2">
                {columns.length} column{columns.length !== 1 ? 's' : ''}
              </Badge>
            </div>
          </div>
        </div>
      </Card.Header>
      <Card.Body className="p-0">
        <div style={{ maxHeight: "500px", overflowY: "auto", overflowX: "auto" }}>
          <Table hover striped variant="dark" className="mb-0">
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#1e293b' }}>
              <tr>
                {columns.map((column) => (
                  <th 
                    key={column} 
                    className="text-uppercase"
                    style={{ 
                      color: "#3b82f6", 
                      fontSize: "0.75rem", 
                      letterSpacing: "0.05em",
                      fontWeight: 700,
                      padding: '12px 16px'
                    }}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex} style={{ transition: 'background-color 0.2s' }}>
                  {row.map((cell, cellIndex) => (
                    <td 
                      key={`${rowIndex}-${cellIndex}`} 
                      style={{ 
                        color: "#e5e7eb",
                        padding: '12px 16px',
                        fontSize: '0.875rem'
                      }}
                    >
                      {cell === null || cell === undefined ? (
                        <span style={{ color: '#6b7280', fontStyle: 'italic' }}>NULL</span>
                      ) : typeof cell === 'number' ? (
                        <span style={{ color: '#10b981' }}>{cell}</span>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </Card.Body>
    </Card>
  );
};
