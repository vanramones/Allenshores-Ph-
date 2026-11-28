import React, { useState, useEffect, useRef } from 'react';
import { Card, Row, Col, Form, Button, Table, Badge, Tabs, Tab } from 'react-bootstrap';
import {
  FaFileAlt, FaCalendarAlt,
  FaUsers, FaStar, FaChartBar, FaFilePdf,
  FaCheckCircle, FaClock, FaTimesCircle
} from 'react-icons/fa';
import { ownerAPI } from '../../services/api';
import Loading from '../../components/common/Loading';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const OwnerReports = () => {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('summary');
  const [dateRange, setDateRange] = useState({ from_date: '', to_date: '' });
  const [summary, setSummary] = useState(null);
  const [bookingsReport, setBookingsReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [reviewsReport, setReviewsReport] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const printRef = useRef();

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [summaryRes, monthlyRes] = await Promise.all([
        ownerAPI.getReportSummary(dateRange),
        ownerAPI.getReportMonthly({ year: selectedYear })
      ]);
      setSummary(summaryRes.data);
      setMonthlyReport(monthlyRes.data);
    } catch (error) {
      console.error('Error fetching reports:', error);
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const fetchFilteredReports = async () => {
    try {
      setLoading(true);
      const [summaryRes, bookingsRes, reviewsRes] = await Promise.all([
        ownerAPI.getReportSummary(dateRange),
        ownerAPI.getReportBookings(dateRange),
        ownerAPI.getReportReviews(dateRange)
      ]);
      setSummary(summaryRes.data);
      setBookingsReport(bookingsRes.data);
      setReviewsReport(reviewsRes.data);
      toast.success('Reports generated successfully');
    } catch (error) {
      console.error('Error fetching filtered reports:', error);
      toast.error('Failed to generate reports');
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (field, value) => {
    setDateRange(prev => ({ ...prev, [field]: value }));
  };

  const handleGenerateReport = () => {
    if (!dateRange.from_date || !dateRange.to_date) {
      toast.warning('Please select both start and end dates');
      return;
    }
    fetchFilteredReports();
  };

  const handleYearChange = async (year) => {
    setSelectedYear(year);
    try {
      const res = await ownerAPI.getReportMonthly({ year });
      setMonthlyReport(res.data);
    } catch (error) {
      toast.error('Failed to load monthly report');
    }
  };

  const exportToPDF = async () => {
    if (!summary) {
      toast.warning('No report data yet. Generate a report first.');
      return;
    }
    toast.info('Generating PDF, please wait...');
    try {
      const element = printRef.current;
      const canvas = await html2canvas(element, { scale: 2, useCORS: true, logging: false });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let y = 10;
      // Header
      pdf.setFontSize(14);
      pdf.setTextColor(15, 118, 110);
      pdf.text('AllenShores PH - Beach Owner Report', 10, y);
      y += 7;
      pdf.setFontSize(9);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Beach: ${summary?.beach?.name || 'N/A'}`, 10, y); y += 5;
      pdf.text(`Generated: ${new Date().toLocaleString()}`, 10, y); y += 5;
      if (dateRange.from_date && dateRange.to_date) {
        pdf.text(`Date Range: ${dateRange.from_date} to ${dateRange.to_date}`, 10, y); y += 5;
      }
      y += 2;
      // Split into pages if needed
      let remaining = imgHeight;
      let srcY = 0;
      while (remaining > 0) {
        const sliceH = Math.min(pageHeight - y - 10, remaining);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = (sliceH / imgWidth) * canvas.width;
        const ctx = sliceCanvas.getContext('2d');
        ctx.drawImage(canvas, 0, srcY * (canvas.width / imgWidth), canvas.width, sliceCanvas.height, 0, 0, canvas.width, sliceCanvas.height);
        pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', 10, y, imgWidth, sliceH);
        srcY += sliceH;
        remaining -= sliceH;
        if (remaining > 0) { pdf.addPage(); y = 10; }
      }
      const beachName = (summary?.beach?.name || 'report').replace(/\s+/g, '_');
      const dateStr = dateRange.from_date && dateRange.to_date ? `${dateRange.from_date}_to_${dateRange.to_date}` : new Date().toISOString().split('T')[0];
      pdf.save(`${beachName}_Report_${dateStr}.pdf`);
      toast.success('PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF export error:', err);
      toast.error('Failed to generate PDF');
    }
  };



  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  if (loading && !summary) return <Loading text="Loading reports..." />;

  return (
    <div className="admin-reports fade-in">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="fw-bold mb-1">
            <FaFileAlt className="me-2" style={{ color: '#0f766e' }} />
            Reports
          </h2>
          <p className="text-muted mb-0">
            {summary?.beach?.name ? `${summary.beach.name.replace(/\s*Updated\s*$/i, '')} - ` : ''}Generate and export reports
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button variant="primary" onClick={exportToPDF} style={{ background: '#0f766e', borderColor: '#0f766e' }}>
            <FaFilePdf className="me-1" /> Download PDF
          </Button>
        </div>
      </div>

      {/* Date Range Filter */}
      <Card className="mb-4">
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col xs={12} sm={6} md={3}>
              <Form.Group>
                <Form.Label className="small fw-semibold text-muted">
                  <FaCalendarAlt className="me-1" /> From Date
                </Form.Label>
                <Form.Control
                  type="date"
                  value={dateRange.from_date}
                  onChange={(e) => handleDateChange('from_date', e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col xs={12} sm={6} md={3}>
              <Form.Group>
                <Form.Label className="small fw-semibold text-muted">
                  <FaCalendarAlt className="me-1" /> To Date
                </Form.Label>
                <Form.Control
                  type="date"
                  value={dateRange.to_date}
                  onChange={(e) => handleDateChange('to_date', e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col xs={12} sm={12} md={3}>
              <Button
                variant="primary"
                className="w-100"
                style={{ background: '#0f766e', borderColor: '#0f766e' }}
                onClick={handleGenerateReport}
                disabled={loading}
              >
                <FaChartBar className="me-1" />
                {loading ? 'Generating...' : 'Generate Report'}
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Report Content */}
      <div ref={printRef}>
        <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
          {/* Summary Tab */}
          <Tab eventKey="summary" title="Summary">
            {summary && (
              <>
                <Row className="g-3 mb-4">
                  <Col xs={6} md={3}>
                    <Card className="text-center h-100">
                      <Card.Body>
                        <FaCalendarAlt size={24} className="text-success mb-2" />
                        <h3 className="fw-bold text-success">{summary.totalBookings}</h3>
                        <small className="text-muted">Total Bookings</small>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col xs={6} md={3}>
                    <Card className="text-center h-100">
                      <Card.Body>
                        <FaUsers size={24} className="text-info mb-2" />
                        <h3 className="fw-bold text-info">{summary.totalGuests}</h3>
                        <small className="text-muted">Total Guests</small>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col xs={6} md={3}>
                    <Card className="text-center h-100">
                      <Card.Body>
                        <FaStar size={24} className="text-warning mb-2" />
                        <h3 className="fw-bold text-warning">{summary.avgRating}</h3>
                        <small className="text-muted">Avg Rating</small>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col xs={6} md={3}>
                    <Card className="text-center h-100">
                      <Card.Body>
                        <FaFileAlt size={24} className="text-primary mb-2" />
                        <h3 className="fw-bold text-primary">{summary.totalReviews}</h3>
                        <small className="text-muted">Total Reviews</small>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>

                <Card>
                  <Card.Header className="bg-white">
                    <h5 className="mb-0 fw-bold">Booking Status Breakdown</h5>
                  </Card.Header>
                  <Card.Body>
                    <Row className="g-3">
                      <Col xs={12} md={4}>
                        <div className="d-flex align-items-center gap-3 p-3 bg-light rounded">
                          <FaCheckCircle size={32} className="text-success" />
                          <div>
                            <h4 className="fw-bold mb-0 text-success">{summary.confirmedBookings}</h4>
                            <small className="text-muted">Confirmed</small>
                          </div>
                        </div>
                      </Col>
                      <Col xs={12} md={4}>
                        <div className="d-flex align-items-center gap-3 p-3 bg-light rounded">
                          <FaClock size={32} className="text-warning" />
                          <div>
                            <h4 className="fw-bold mb-0 text-warning">{summary.pendingBookings}</h4>
                            <small className="text-muted">Pending</small>
                          </div>
                        </div>
                      </Col>
                      <Col xs={12} md={4}>
                        <div className="d-flex align-items-center gap-3 p-3 bg-light rounded">
                          <FaTimesCircle size={32} className="text-danger" />
                          <div>
                            <h4 className="fw-bold mb-0 text-danger">{summary.cancelledBookings}</h4>
                            <small className="text-muted">Cancelled</small>
                          </div>
                        </div>
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>
              </>
            )}
          </Tab>

          {/* Monthly Tab */}
          <Tab eventKey="monthly" title="Monthly Stats">
            <Card>
              <Card.Header className="bg-white d-flex justify-content-between align-items-center flex-wrap gap-2">
                <h5 className="mb-0 fw-bold">Monthly Booking Statistics</h5>
                <Form.Select
                  style={{ width: 'auto' }}
                  value={selectedYear}
                  onChange={(e) => handleYearChange(parseInt(e.target.value))}
                >
                  {[2024, 2025, 2026, 2027].map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </Form.Select>
              </Card.Header>
              <Card.Body className="p-0">
                {monthlyReport && (
                  <Table responsive hover className="mb-0">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Total</th>
                        <th>Confirmed</th>
                        <th>Pending</th>
                        <th>Cancelled</th>
                        <th>Guests</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyReport.data.map(month => (
                        <tr key={month.month}>
                          <td><strong>{month.name}</strong></td>
                          <td>{month.total_bookings}</td>
                          <td className="text-success">{month.confirmed}</td>
                          <td className="text-warning">{month.pending}</td>
                          <td className="text-danger">{month.cancelled}</td>
                          <td>{month.total_guests}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="table-light">
                      <tr>
                        <td><strong>Total</strong></td>
                        <td><strong>{monthlyReport.data.reduce((s, m) => s + m.total_bookings, 0)}</strong></td>
                        <td className="text-success"><strong>{monthlyReport.data.reduce((s, m) => s + m.confirmed, 0)}</strong></td>
                        <td className="text-warning"><strong>{monthlyReport.data.reduce((s, m) => s + m.pending, 0)}</strong></td>
                        <td className="text-danger"><strong>{monthlyReport.data.reduce((s, m) => s + m.cancelled, 0)}</strong></td>
                        <td><strong>{monthlyReport.data.reduce((s, m) => s + m.total_guests, 0)}</strong></td>
                      </tr>
                    </tfoot>
                  </Table>
                )}
              </Card.Body>
            </Card>
          </Tab>

          {/* Bookings Tab */}
          <Tab eventKey="bookings" title="Bookings">
            <Card>
              <Card.Header className="bg-white">
                <h5 className="mb-0 fw-bold">Bookings Report</h5>
              </Card.Header>
              <Card.Body className="p-0">
                {!bookingsReport ? (
                  <div className="text-center py-5">
                    <FaCalendarAlt size={48} className="text-muted mb-3" />
                    <p className="text-muted">Select a date range and generate report to view bookings</p>
                  </div>
                ) : bookingsReport.bookings.length === 0 ? (
                  <div className="text-center py-5">
                    <p className="text-muted">No bookings found in this date range</p>
                  </div>
                ) : (
                  <Table responsive hover className="mb-0">
                    <thead>
                      <tr>
                        <th>Ref</th>
                        <th>Customer</th>
                        <th>Date</th>
                        <th>People</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookingsReport.bookings.map(booking => (
                        <tr key={booking.id}>
                          <td><code className="text-primary">{booking.booking_ref}</code></td>
                          <td>
                            <div className="fw-semibold">{booking.full_name}</div>
                            <small className="text-muted">{booking.email}</small>
                          </td>
                          <td>{formatDate(booking.visit_date)}</td>
                          <td>{booking.people}</td>
                          <td>
                            <Badge bg={
                              booking.status === 'confirmed' ? 'success' :
                              booking.status === 'pending' ? 'warning' : 'danger'
                            }>
                              {booking.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Card.Body>
            </Card>
          </Tab>

          {/* Reviews Tab */}
          <Tab eventKey="reviews" title="Reviews">
            <Card>
              <Card.Header className="bg-white">
                <h5 className="mb-0 fw-bold">Reviews Report</h5>
              </Card.Header>
              <Card.Body>
                {!reviewsReport ? (
                  <div className="text-center py-5">
                    <FaStar size={48} className="text-muted mb-3" />
                    <p className="text-muted">Select a date range and generate report to view reviews</p>
                  </div>
                ) : (
                  <>
                    <Row className="g-3 mb-4">
                      <Col xs={6} md={3}>
                        <div className="text-center p-3 bg-light rounded">
                          <h4 className="fw-bold text-primary">{reviewsReport.stats.total}</h4>
                          <small className="text-muted">Total Reviews</small>
                        </div>
                      </Col>
                      <Col xs={6} md={3}>
                        <div className="text-center p-3 bg-light rounded">
                          <h4 className="fw-bold text-warning">{reviewsReport.stats.avgRating}</h4>
                          <small className="text-muted">Avg Rating</small>
                        </div>
                      </Col>
                      {reviewsReport.stats.ratingDistribution.slice(0, 2).map(r => (
                        <Col xs={6} md={3} key={r.rating}>
                          <div className="text-center p-3 bg-light rounded">
                            <h4 className="fw-bold">{r.count}</h4>
                            <small className="text-muted">{r.rating} Star Reviews</small>
                          </div>
                        </Col>
                      ))}
                    </Row>
                    <Table responsive hover className="mb-0">
                      <thead>
                        <tr>
                          <th>Reviewer</th>
                          <th>Rating</th>
                          <th>Comment</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reviewsReport.reviews.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="text-center text-muted py-3">No reviews in this date range</td>
                          </tr>
                        ) : (
                          reviewsReport.reviews.slice(0, 20).map(review => (
                            <tr key={review.id}>
                              <td>{review.reviewer_name || review.author || 'Anonymous'}</td>
                              <td>
                                <Badge bg="warning">
                                  <FaStar className="me-1" />{review.rating}
                                </Badge>
                              </td>
                              <td style={{ maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {review.comment || 'No comment'}
                              </td>
                              <td>{formatDate(review.created_at)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </Table>
                  </>
                )}
              </Card.Body>
            </Card>
          </Tab>
        </Tabs>
      </div>
    </div>
  );
};

export default OwnerReports;
