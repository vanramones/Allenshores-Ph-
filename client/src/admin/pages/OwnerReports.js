import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Form, Button, Table, Badge, Tabs, Tab, Spinner } from 'react-bootstrap';
import {
  FaFileAlt, FaCalendarAlt,
  FaUsers, FaStar, FaChartBar, FaFilePdf,
  FaCheckCircle, FaClock, FaTimesCircle,
  FaChevronDown, FaChevronUp
} from 'react-icons/fa';
import { ownerAPI } from '../../services/api';
import Loading from '../../components/common/Loading';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const OwnerReports = () => {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('summary');
  const [dateRange, setDateRange] = useState({ from_date: '', to_date: '' });
  const [summary, setSummary] = useState(null);
  const [bookingsReport, setBookingsReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [reviewsReport, setReviewsReport] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [expandedMonth, setExpandedMonth] = useState(null);
  const [monthBookings, setMonthBookings] = useState({});
  const [monthLoading, setMonthLoading] = useState(null);


  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      // Load all data on initial load (no date filter = all-time)
      const [summaryRes, bookingsRes, reviewsRes, monthlyRes] = await Promise.all([
        ownerAPI.getReportSummary({}),
        ownerAPI.getReportBookings({}),
        ownerAPI.getReportReviews({}),
        ownerAPI.getReportMonthly({ year: selectedYear })
      ]);
      setSummary(summaryRes.data);
      setBookingsReport(bookingsRes.data);
      setReviewsReport(reviewsRes.data);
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
      setExpandedMonth(null);
      setMonthBookings({});
      const [summaryRes, bookingsRes, reviewsRes, monthlyRes] = await Promise.all([
        ownerAPI.getReportSummary(dateRange),
        ownerAPI.getReportBookings(dateRange),
        ownerAPI.getReportReviews(dateRange),
        ownerAPI.getReportMonthly({ year: selectedYear })
      ]);
      setSummary(summaryRes.data);
      setBookingsReport(bookingsRes.data);
      setReviewsReport(reviewsRes.data);
      setMonthlyReport(monthlyRes.data);
      toast.success('Report generated successfully');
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
    setExpandedMonth(null);
    setMonthBookings({});
    try {
      const res = await ownerAPI.getReportMonthly({ year });
      setMonthlyReport(res.data);
    } catch (error) {
      toast.error('Failed to load monthly report');
    }
  };

  const handleMonthClick = async (month) => {
    // month: { month: 1-12, name, total_bookings, ... }
    if (expandedMonth === month.month) {
      setExpandedMonth(null);
      return;
    }
    setExpandedMonth(month.month);
    if (monthBookings[month.month]) return; // already fetched
    setMonthLoading(month.month);
    try {
      const monthNum = String(month.month).padStart(2, '0');
      const daysInMonth = new Date(selectedYear, month.month, 0).getDate();
      const from_date = `${selectedYear}-${monthNum}-01`;
      const to_date = `${selectedYear}-${monthNum}-${daysInMonth}`;
      const res = await ownerAPI.getReportBookings({ from_date, to_date });
      setMonthBookings(prev => ({ ...prev, [month.month]: res.data.bookings || [] }));
    } catch (err) {
      toast.error('Failed to load bookings for this month');
    } finally {
      setMonthLoading(null);
    }
  };

  const exportToPDF = () => {
    if (!summary) {
      toast.warning('Please generate a report first before downloading PDF.');
      return;
    }

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = pdf.internal.pageSize.getWidth();   // 210
    const H = pdf.internal.pageSize.getHeight();  // 297
    const teal     = [15, 118, 110];
    const tealDark = [10, 85, 80];
    const tealLight= [204, 251, 241];
    const white    = [255, 255, 255];
    const dark     = [30, 41, 59];
    const slate    = [71, 85, 105];
    const green    = [21, 128, 61];
    const amber    = [146, 64, 14];
    const red      = [185, 28, 28];
    const purple   = [109, 40, 217];
    const beachName = summary?.beach?.name || 'N/A';
    const dateLabel = dateRange.from_date && dateRange.to_date
      ? `${dateRange.from_date}  to  ${dateRange.to_date}`
      : 'All-time';
    const fmtMoney = (n) => `PHP ${Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

    // ── Decorative header band ───────────────────────────────────────────
    // Dark teal top bar
    pdf.setFillColor(...tealDark);
    pdf.rect(0, 0, W, 36, 'F');
    // Accent stripe
    pdf.setFillColor(13, 148, 136);
    pdf.rect(0, 36, W, 3, 'F');

    // Logo circle
    pdf.setFillColor(...white);
    pdf.circle(18, 18, 10, 'F');
    pdf.setFillColor(...teal);
    pdf.circle(18, 18, 8, 'F');
    pdf.setTextColor(...white);
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'bold');
    pdf.text('AP', 18, 20, { align: 'center' });

    // Title
    pdf.setTextColor(...white);
    pdf.setFontSize(20);
    pdf.setFont('helvetica', 'bold');
    pdf.text('AllenShores PH', 32, 14);
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(167, 243, 208);
    pdf.text('Beach Owner Report  -  Bookings & Reviews', 32, 22);

    // Beach info
    pdf.setFontSize(8);
    pdf.setTextColor(204, 251, 241);
    pdf.text(`Beach: ${beachName}`, 32, 30);
    pdf.text(`Period: ${dateLabel}`, 110, 30);

    // Generated timestamp (right aligned)
    pdf.setFontSize(7.5);
    pdf.setTextColor(167, 243, 208);
    pdf.text(`Generated: ${new Date().toLocaleString()}`, W - 8, 30, { align: 'right' });

    let y = 46;

    // ── Section title helper ─────────────────────────────────────────────
    const sectionTitle = (title, color = teal) => {
      if (y > H - 25) { pdf.addPage(); y = 12; }
      pdf.setFillColor(...color);
      pdf.rect(8, y, W - 16, 8, 'F');
      // left accent bar
      pdf.setFillColor(167, 243, 208);
      pdf.rect(8, y, 3, 8, 'F');
      pdf.setTextColor(...white);
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'bold');
      pdf.text(title, 14, y + 5.5);
      y += 11;
    };

    // ── Stats summary cards ──────────────────────────────────────────────
    if (bookingsReport?.stats) {
      const { confirmed, pending, cancelled, totalGuests: tg, totalRevenue: tr } = bookingsReport.stats;
      const cards = [
        { label: 'Total Bookings', value: String(bookingsReport.bookings.length), bg: teal,    fg: white  },
        { label: 'Confirmed',      value: String(confirmed), bg: [22, 101, 52],  fg: white  },
        { label: 'Pending',        value: String(pending),   bg: [120, 53, 15],  fg: white  },
        { label: 'Cancelled',      value: String(cancelled), bg: [153, 27, 27],  fg: white  },
        { label: 'Total Guests',   value: String(tg),        bg: [30, 64, 175],  fg: white  },
        { label: 'Total Revenue',  value: fmtMoney(tr),      bg: [88, 28, 135],  fg: white  },
      ];
      const cardW = (W - 16) / cards.length;
      cards.forEach((c, i) => {
        const cx = 8 + i * cardW;
        pdf.setFillColor(...c.bg);
        pdf.roundedRect(cx, y, cardW - 2, 16, 2, 2, 'F');
        pdf.setTextColor(...c.fg);
        pdf.setFontSize(13);
        pdf.setFont('helvetica', 'bold');
        pdf.text(c.value, cx + (cardW - 2) / 2, y + 9, { align: 'center' });
        pdf.setFontSize(6.5);
        pdf.setFont('helvetica', 'normal');
        pdf.text(c.label, cx + (cardW - 2) / 2, y + 14, { align: 'center' });
      });
      y += 20;
    }

    // ── 1. Bookings Detail ───────────────────────────────────────────────
    if (bookingsReport && bookingsReport.bookings && bookingsReport.bookings.length > 0) {
      sectionTitle(`1.  Bookings Detail  (${bookingsReport.bookings.length} records)`);
      const { totalGuests: tg, totalRevenue: tr } = bookingsReport.stats;

      autoTable(pdf, {
        startY: y,
        head: [['Ref #', 'Full Name', 'Email', 'Phone', 'Nationality', 'Visit Date', 'Pax', 'Visit Type', 'Status', 'Amount']],
        body: bookingsReport.bookings.map(b => {
          const price  = parseFloat(b.beach_price || 0);
          const people = parseInt(b.people || 0);
          const total  = parseFloat(b.total_amount || (price * people) || 0);
          return [
            b.booking_ref || '—',
            b.full_name   || '—',
            b.email       || '—',
            b.phone       || '—',
            b.nationality || '—',
            formatDate(b.visit_date),
            String(people),
            (b.visit_type || '—').replace('_', ' '),
            (b.status || '').toUpperCase(),
            fmtMoney(total),
          ];
        }),
        foot: [['', 'GRAND TOTAL', '', '', '', '', String(tg), '', '', fmtMoney(tr)]],
        styles: {
          fontSize: 7,
          cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 },
          textColor: dark,
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: teal,
          textColor: white,
          fontStyle: 'bold',
          fontSize: 7,
          halign: 'center',
        },
        footStyles: {
          fillColor: tealDark,
          textColor: white,
          fontStyle: 'bold',
          fontSize: 7.5,
        },
        alternateRowStyles: { fillColor: [240, 253, 250] },
        // Portrait A4: usable width ~194mm (210 - 8*2 margins)
        columnStyles: {
          0: { cellWidth: 20, fontStyle: 'bold', textColor: teal }, // Ref
          1: { cellWidth: 24 },                                      // Full Name
          2: { cellWidth: 34 },                                      // Email
          3: { cellWidth: 20 },                                      // Phone
          4: { cellWidth: 16 },                                      // Nationality
          5: { cellWidth: 20 },                                      // Visit Date
          6: { cellWidth: 9, halign: 'center', fontStyle: 'bold' }, // Pax
          7: { cellWidth: 16 },                                      // Visit Type
          8: { cellWidth: 20, halign: 'center', fontStyle: 'bold' }, // Status
          9: { cellWidth: 21, halign: 'right', fontStyle: 'bold' },  // Amount
        },
        didParseCell: (data) => {
          if (data.column.index === 8 && data.section === 'body') {
            const val = (data.cell.raw || '').toString();
            if (val === 'CONFIRMED')      data.cell.styles.textColor = green;
            else if (val === 'PENDING')   data.cell.styles.textColor = amber;
            else if (val === 'CANCELLED') data.cell.styles.textColor = red;
          }
          if (data.column.index === 9 && data.section === 'body') {
            data.cell.styles.textColor = purple;
          }
        },
        margin: { left: 8, right: 8 },
      });
      y = pdf.lastAutoTable.finalY + 10;
    }

    // ── 2. Reviews ───────────────────────────────────────────────────────
    if (reviewsReport && reviewsReport.reviews && reviewsReport.reviews.length > 0) {
      if (y > H - 30) { pdf.addPage(); y = 12; }
      sectionTitle(`2.  Reviews  (${reviewsReport.reviews.length} records)`, [30, 64, 175]);
      autoTable(pdf, {
        startY: y,
        head: [['Reviewer', 'Rating', 'Comment', 'Date']],
        body: reviewsReport.reviews.map(r => [
          r.reviewer_name || r.author || 'Anonymous',
          `${r.rating} / 5`,
          r.comment || '—',
          formatDate(r.created_at),
        ]),
        styles: { fontSize: 8, cellPadding: 3, textColor: dark, lineColor: [226, 232, 240], lineWidth: 0.2 },
        headStyles: { fillColor: [30, 64, 175], textColor: white, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [239, 246, 255] },
        columnStyles: {
          0: { cellWidth: 40 },
          1: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
          2: { cellWidth: 180 },
          3: { cellWidth: 30 },
        },
        didParseCell: (data) => {
          if (data.column.index === 1 && data.section === 'body') {
            const rating = parseFloat(data.cell.raw || 0);
            if (rating >= 4)      data.cell.styles.textColor = green;
            else if (rating >= 3) data.cell.styles.textColor = amber;
            else                  data.cell.styles.textColor = red;
          }
        },
        margin: { left: 8, right: 8 },
      });
      y = pdf.lastAutoTable.finalY + 8;
    }

    // ── Footer on every page ─────────────────────────────────────────────
    const pageCount = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      // footer bar
      pdf.setFillColor(...tealDark);
      pdf.rect(0, H - 8, W, 8, 'F');
      pdf.setFontSize(7);
      pdf.setTextColor(...tealLight);
      pdf.text('AllenShores PH  —  Confidential Beach Owner Report', 10, H - 3.5);
      pdf.text(`Page ${i} of ${pageCount}`, W - 10, H - 3.5, { align: 'right' });
      pdf.setTextColor(167, 243, 208);
      pdf.text(new Date().toLocaleDateString(), W / 2, H - 3.5, { align: 'center' });
    }

    const fileBeach = (summary?.beach?.name || 'report').replace(/\s+/g, '_');
    const fileDate  = dateRange.from_date && dateRange.to_date
      ? `${dateRange.from_date}_to_${dateRange.to_date}`
      : new Date().toISOString().split('T')[0];
    pdf.save(`${fileBeach}_Report_${fileDate}.pdf`);
    toast.success('PDF downloaded successfully!');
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
      <div>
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
                <div>
                  <h5 className="mb-0 fw-bold">Monthly Booking Statistics</h5>
                  <small className="text-muted">Booking breakdown per month for {selectedYear}</small>
                </div>
                {/* Styled year dropdown */}
                <div className="d-flex align-items-center gap-2">
                  <small className="text-muted fw-semibold">Year:</small>
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <Form.Select
                      value={selectedYear}
                      onChange={(e) => handleYearChange(parseInt(e.target.value))}
                      style={{
                        width: '110px',
                        fontWeight: '600',
                        color: '#0f766e',
                        borderColor: '#0f766e',
                        borderRadius: '8px',
                        paddingRight: '32px',
                        cursor: 'pointer',
                        appearance: 'none',
                        background: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%)',
                        boxShadow: '0 1px 4px rgba(15,118,110,0.15)'
                      }}
                    >
                      {[2023, 2024, 2025, 2026, 2027].map(year => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </Form.Select>
                    <FaCalendarAlt
                      size={12}
                      style={{
                        position: 'absolute', right: '10px', top: '50%',
                        transform: 'translateY(-50%)', color: '#0f766e', pointerEvents: 'none'
                      }}
                    />
                  </div>
                </div>
              </Card.Header>
              <Card.Body className="p-0">
                {monthlyReport && (() => {
                  const totalBookings = monthlyReport.data.reduce((s, m) => s + m.total_bookings, 0);
                  const maxBookings = Math.max(...monthlyReport.data.map(m => m.total_bookings), 1);
                  return (
                    <Table responsive className="mb-0" style={{ fontSize: '0.9rem' }}>
                      <thead style={{ background: 'linear-gradient(135deg, #0f766e, #0d9488)', color: '#fff' }}>
                        <tr>
                          <th style={{ color: '#fff', borderBottom: 'none', paddingLeft: '16px' }}>Month</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Bookings</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>
                            <span style={{ background: 'rgba(255,255,255,0.2)', padding: '2px 8px', borderRadius: '12px' }}>Confirmed</span>
                          </th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>
                            <span style={{ background: 'rgba(255,255,255,0.2)', padding: '2px 8px', borderRadius: '12px' }}>Pending</span>
                          </th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>
                            <span style={{ background: 'rgba(255,255,255,0.2)', padding: '2px 8px', borderRadius: '12px' }}>Cancelled</span>
                          </th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Guests</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Distribution</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyReport.data.map((month, idx) => {
                          const hasData = month.total_bookings > 0;
                          const isExpanded = expandedMonth === month.month;
                          const isLoadingThis = monthLoading === month.month;
                          const bkgs = monthBookings[month.month] || [];
                          return (
                            <React.Fragment key={month.month}>
                              <tr
                                onClick={() => handleMonthClick(month)}
                                style={{
                                  cursor: 'pointer',
                                  background: isExpanded
                                    ? '#ccfbf1'
                                    : hasData
                                      ? (idx % 2 === 0 ? '#f0fdfa' : '#fff')
                                      : (idx % 2 === 0 ? '#fafafa' : '#fff'),
                                  borderLeft: hasData ? '3px solid #0f766e' : '3px solid transparent',
                                  transition: 'background 0.15s'
                                }}
                                title={hasData ? `Click to ${isExpanded ? 'collapse' : 'view bookings for'} ${month.name}` : ''}
                              >
                                <td style={{ paddingLeft: '16px', fontWeight: hasData ? '700' : '400', color: hasData ? '#0f766e' : '#6c757d' }}>
                                  <span className="d-flex align-items-center gap-2">
                                    {month.name}
                                    {hasData && (
                                      isExpanded
                                        ? <FaChevronUp size={11} style={{ color: '#0f766e' }} />
                                        : <FaChevronDown size={11} style={{ color: '#0f766e' }} />
                                    )}
                                  </span>
                                </td>
                                <td>
                                  <span style={{ fontWeight: '700', color: hasData ? '#1e293b' : '#adb5bd', fontSize: hasData ? '1rem' : '0.9rem' }}>
                                    {month.total_bookings}
                                  </span>
                                </td>
                                <td>
                                  {hasData ? (
                                    <Badge bg="success" pill style={{ fontSize: '0.8rem', padding: '4px 10px' }}>{month.confirmed}</Badge>
                                  ) : <span className="text-muted">—</span>}
                                </td>
                                <td>
                                  {hasData ? (
                                    <Badge bg="warning" text="dark" pill style={{ fontSize: '0.8rem', padding: '4px 10px' }}>{month.pending}</Badge>
                                  ) : <span className="text-muted">—</span>}
                                </td>
                                <td>
                                  {hasData ? (
                                    <Badge bg="danger" pill style={{ fontSize: '0.8rem', padding: '4px 10px' }}>{month.cancelled}</Badge>
                                  ) : <span className="text-muted">—</span>}
                                </td>
                                <td>
                                  <span style={{ color: hasData ? '#0f766e' : '#adb5bd', fontWeight: hasData ? '600' : '400' }}>
                                    {month.total_guests > 0 ? month.total_guests : '—'}
                                  </span>
                                </td>
                                <td style={{ minWidth: '120px' }}>
                                  {hasData ? (
                                    <div style={{ display: 'flex', height: '10px', borderRadius: '5px', overflow: 'hidden', background: '#e9ecef' }}>
                                      {month.confirmed > 0 && <div style={{ width: `${(month.confirmed / month.total_bookings) * 100}%`, background: '#198754' }} title={`Confirmed: ${month.confirmed}`} />}
                                      {month.pending > 0 && <div style={{ width: `${(month.pending / month.total_bookings) * 100}%`, background: '#ffc107' }} title={`Pending: ${month.pending}`} />}
                                      {month.cancelled > 0 && <div style={{ width: `${(month.cancelled / month.total_bookings) * 100}%`, background: '#dc3545' }} title={`Cancelled: ${month.cancelled}`} />}
                                    </div>
                                  ) : (
                                    <div style={{ height: '10px', borderRadius: '5px', background: '#e9ecef' }} />
                                  )}
                                </td>
                              </tr>
                              {/* Expandable bookings row */}
                              {isExpanded && (
                                <tr style={{ background: '#f0fdfa' }}>
                                  <td colSpan={7} style={{ padding: '0 16px 16px 32px', borderLeft: '3px solid #0f766e' }}>
                                    <div style={{ marginTop: '12px' }}>
                                      <div className="d-flex align-items-center gap-2 mb-2">
                                        <FaCalendarAlt size={13} style={{ color: '#0f766e' }} />
                                        <strong style={{ color: '#0f766e', fontSize: '0.9rem' }}>
                                          Bookings for {month.name} {selectedYear}
                                        </strong>
                                      </div>
                                      {isLoadingThis ? (
                                        <div className="d-flex align-items-center gap-2 text-muted py-2">
                                          <Spinner size="sm" animation="border" style={{ color: '#0f766e' }} />
                                          <small>Loading bookings...</small>
                                        </div>
                                      ) : bkgs.length === 0 ? (
                                        <small className="text-muted">No booking records found for this month.</small>
                                      ) : (
                                        <Table size="sm" bordered hover className="mb-0" style={{ background: '#fff', fontSize: '0.82rem', borderRadius: '8px', overflow: 'hidden' }}>
                                          <thead style={{ background: '#0f766e', color: '#fff' }}>
                                            <tr>
                                              <th style={{ color: '#fff', borderBottom: 'none' }}>Reference</th>
                                              <th style={{ color: '#fff', borderBottom: 'none' }}>Customer</th>
                                              <th style={{ color: '#fff', borderBottom: 'none' }}>Visit Date</th>
                                              <th style={{ color: '#fff', borderBottom: 'none' }}>People</th>
                                              <th style={{ color: '#fff', borderBottom: 'none' }}>Status</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {bkgs.map(b => (
                                              <tr key={b.id}>
                                                <td><code style={{ color: '#0f766e' }}>{b.booking_ref}</code></td>
                                                <td>
                                                  <div className="fw-semibold">{b.full_name}</div>
                                                  <small className="text-muted">{b.email}</small>
                                                </td>
                                                <td>{formatDate(b.visit_date)}</td>
                                                <td>{b.people}</td>
                                                <td>
                                                  <Badge bg={b.status === 'confirmed' ? 'success' : b.status === 'pending' ? 'warning' : 'danger'}
                                                    text={b.status === 'pending' ? 'dark' : undefined} pill>
                                                    {b.status}
                                                  </Badge>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </Table>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr style={{ background: '#0f766e' }}>
                          <td style={{ color: '#fff', fontWeight: '700', paddingLeft: '16px' }}>Year Total</td>
                          <td style={{ color: '#fff', fontWeight: '700' }}>{totalBookings}</td>
                          <td>
                            <Badge bg="success" pill style={{ fontSize: '0.8rem', padding: '4px 10px' }}>
                              {monthlyReport.data.reduce((s, m) => s + m.confirmed, 0)}
                            </Badge>
                          </td>
                          <td>
                            <Badge bg="warning" text="dark" pill style={{ fontSize: '0.8rem', padding: '4px 10px' }}>
                              {monthlyReport.data.reduce((s, m) => s + m.pending, 0)}
                            </Badge>
                          </td>
                          <td>
                            <Badge bg="danger" pill style={{ fontSize: '0.8rem', padding: '4px 10px' }}>
                              {monthlyReport.data.reduce((s, m) => s + m.cancelled, 0)}
                            </Badge>
                          </td>
                          <td style={{ color: '#fff', fontWeight: '700' }}>{monthlyReport.data.reduce((s, m) => s + m.total_guests, 0)}</td>
                          <td style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem' }}>
                            {totalBookings > 0 ? `${totalBookings} total` : 'No data yet'}
                          </td>
                        </tr>
                      </tfoot>
                    </Table>
                  );
                })()}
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
                  <>
                    {/* Summary cards */}
                    <div className="d-flex gap-3 flex-wrap p-3" style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      {[
                        { label: 'Total Bookings', value: bookingsReport.stats.total, color: '#0f766e' },
                        { label: 'Confirmed', value: bookingsReport.stats.confirmed, color: '#15803d' },
                        { label: 'Pending', value: bookingsReport.stats.pending, color: '#a16207' },
                        { label: 'Cancelled', value: bookingsReport.stats.cancelled, color: '#b91c1c' },
                        { label: 'Total Guests', value: bookingsReport.stats.totalGuests, color: '#0369a1' },
                        ...(bookingsReport.stats.totalRevenue > 0 ? [{
                          label: 'Total Revenue',
                          value: `₱${Number(bookingsReport.stats.totalRevenue).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
                          color: '#7c3aed'
                        }] : [])
                      ].map(item => (
                        <div key={item.label} style={{ background: '#fff', border: `1px solid ${item.color}22`, borderRadius: '8px', padding: '8px 16px', minWidth: '110px' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: '700', color: item.color }}>{item.value}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.label}</div>
                        </div>
                      ))}
                    </div>

                    <Table responsive hover className="mb-0" style={{ fontSize: '0.875rem' }}>
                      <thead style={{ background: 'linear-gradient(135deg, #0f766e, #0d9488)', color: '#fff' }}>
                        <tr>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Ref #</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Full Name</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Email</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Phone</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Nationality</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Visit Date</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>People</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Visit Type</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Total</th>
                          <th style={{ color: '#fff', borderBottom: 'none' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookingsReport.bookings.map((booking, idx) => {
                          const price = parseFloat(booking.beach_price || 0);
                          const people = parseInt(booking.people || 0);
                          const total = parseFloat(booking.total_amount || (price * people) || 0);
                          return (
                            <tr key={booking.id} style={{ background: idx % 2 === 0 ? '#f0fdfa' : '#fff' }}>
                              <td><code style={{ color: '#0f766e', fontWeight: '600' }}>{booking.booking_ref}</code></td>
                              <td><span className="fw-semibold">{booking.full_name}</span></td>
                              <td>
                                <a href={`mailto:${booking.email}`} style={{ color: '#0f766e', textDecoration: 'none', fontWeight: '500' }}>
                                  {booking.email}
                                </a>
                              </td>
                              <td>{booking.phone || <span className="text-muted">—</span>}</td>
                              <td>{booking.nationality || <span className="text-muted">—</span>}</td>
                              <td>{formatDate(booking.visit_date)}</td>
                              <td className="text-center fw-semibold">{booking.people}</td>
                              <td>
                                <Badge bg="secondary" style={{ fontWeight: '500', fontSize: '0.75rem' }}>
                                  {(booking.visit_type || '').replace('_', ' ')}
                                </Badge>
                              </td>
                              <td className="fw-bold" style={{ color: '#7c3aed' }}>
                                {total > 0 ? `₱${total.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '—'}
                              </td>
                              <td>
                                <Badge bg={
                                  booking.status === 'confirmed' ? 'success' :
                                  booking.status === 'pending' ? 'warning' : 'danger'
                                } text={booking.status === 'pending' ? 'dark' : undefined} pill>
                                  {booking.status}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot style={{ background: '#0f766e' }}>
                        <tr>
                          <td colSpan={6} style={{ color: '#fff', fontWeight: '700', paddingLeft: '12px' }}>TOTAL</td>
                          <td className="text-center" style={{ color: '#fff', fontWeight: '700' }}>
                            {bookingsReport.stats.totalGuests}
                          </td>
                          <td></td>
                          <td style={{ color: '#fff', fontWeight: '700' }}>
                            {bookingsReport.stats.totalRevenue > 0
                              ? `₱${Number(bookingsReport.stats.totalRevenue).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
                              : '—'}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </Table>
                  </>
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
