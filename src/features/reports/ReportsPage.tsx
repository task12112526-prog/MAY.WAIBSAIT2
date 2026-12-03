import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AccountBalanceRounded, AssessmentRounded, BadgeRounded, ExpandMoreRounded, GroupsRounded,
  HomeWorkRounded, MosqueRounded, VisibilityRounded, DownloadRounded, PictureAsPdfRounded,
} from '@mui/icons-material';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Chip,
  CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, GlobalStyles, Grid, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { strToU8, zipSync } from 'fflate';
import PageHeading from '../../components/PageHeading';
import { useI18n } from '../../i18n';
import { useAuth } from '../auth/AuthProvider';
import { useMosqueScope } from '../mosques/MosqueScope';
import { resources } from '../resources/definitions';
import { resourceRepository } from '../../services/repository';
import { isLocalDemoEnabled, localizeDemoText } from '../../services/localDemo';
import type { DbRow, ResourceDefinition } from '../../types';

type ReportGroup = 'administration' | 'staffGroup' | 'propertyRentalsGroup' | 'finance' | 'operations' | 'community';

const groupOrder: { key: ReportGroup; icon: ReactNode }[] = [
  { key: 'administration', icon: <AssessmentRounded /> },
  { key: 'staffGroup', icon: <BadgeRounded /> },
  { key: 'propertyRentalsGroup', icon: <HomeWorkRounded /> },
  { key: 'finance', icon: <AccountBalanceRounded /> },
  { key: 'operations', icon: <MosqueRounded /> },
  { key: 'community', icon: <GroupsRounded /> },
];

const reportGroups: Record<string, ReportGroup> = {
  'bank-accounts': 'finance',
  'bank-transactions': 'finance',
  'bank-cheques': 'finance',
  staff: 'staffGroup',
  properties: 'propertyRentalsGroup',
  tenants: 'propertyRentalsGroup',
  leases: 'propertyRentalsGroup',
  'rent-dues': 'propertyRentalsGroup',
  'rent-payments': 'propertyRentalsGroup',
  'staff-payments': 'staffGroup',
  'staff-benefits': 'staffGroup',
  utilities: 'operations',
  maintenance: 'operations',
  transactions: 'finance',
  donations: 'finance',
  'prayer-times': 'operations',
  attendance: 'operations',
  worshippers: 'community',
  programs: 'community',
  registrations: 'community',
  bookings: 'community',
  announcements: 'community',
  'legal-matters': 'administration',
};

const measureFields: Record<string, string> = {
  'rent-dues': 'balance_due',
  'rent-payments': 'amount',
  'staff-payments': 'amount',
  utilities: 'amount',
  donations: 'amount',
};

const pageSize = 25;
const excelMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function excelColumn(index: number): string {
  let number = index + 1;
  let name = '';
  while (number > 0) {
    number -= 1;
    name = String.fromCharCode(65 + (number % 26)) + name;
    number = Math.floor(number / 26);
  }
  return name;
}

function escapeXml(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[character] ?? character);
}

function excelCell(value: unknown, reference: string): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${reference}"><v>${value}</v></c>`;
  }
  if (typeof value === 'boolean') {
    return `<c r="${reference}" t="b"><v>${value ? 1 : 0}</v></c>`;
  }
  const text = (value === null || value === undefined ? '' : String(value)).slice(0, 32767);
  return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
}

function createExcelFile(rows: unknown[][]): Blob {
  const worksheetRows = rows.map((row, rowIndex) =>
    `<row r="${rowIndex + 1}">${row.map((value, columnIndex) =>
      excelCell(value, `${excelColumn(columnIndex)}${rowIndex + 1}`)).join('')}</row>`).join('');
  const filterEnd = `${excelColumn(Math.max(0, (rows[4]?.length ?? 1) - 1))}${rows.length}`;
  const files = {
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${worksheetRows}</sheetData><autoFilter ref="A5:${filterEnd}"/></worksheet>`),
  };
  return new Blob([zipSync(files)], { type: excelMimeType });
}

async function loadReportRows(definition: ResourceDefinition): Promise<DbRow[]> {
  const reportRows: DbRow[] = [];
  let total = 0;
  let page = 0;
  do {
    const result = await resourceRepository.list(definition, {
      page,
      pageSize: 500,
      search: '',
      sortBy: definition.orderField,
      sortDirection: 'desc',
    });
    reportRows.push(...result.rows);
    total = result.total;
    page += 1;
    if (result.rows.length === 0 && reportRows.length < total) {
      throw new Error('The report data could not be fully loaded. Please try again.');
    }
  } while (reportRows.length < total);
  return reportRows;
}

function cellValue(value: unknown, locale: 'ur' | 'en', demo: boolean, t: (key: string) => string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return t(value ? 'true' : 'false');
  if (typeof value === 'object') return JSON.stringify(value);
  return demo ? localizeDemoText(value, locale) : String(value);
}

export default function ReportsPage() {
  const { t, locale } = useI18n();
  const { role } = useAuth();
  const { mosqueId, mosques } = useMosqueScope();
  const [selected, setSelected] = useState<ResourceDefinition | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(pageSize);
  const [printing, setPrinting] = useState(false);
  const demo = isLocalDemoEnabled();

  useEffect(() => {
    const resetPrinting = () => setPrinting(false);
    window.addEventListener('afterprint', resetPrinting);
    return () => window.removeEventListener('afterprint', resetPrinting);
  }, []);

  const groups = useMemo(() => {
    const accessible = Object.values(resources).filter((definition, index, definitions) =>
      reportGroups[definition.key]
      && role !== null
      && (definition.readRoles ?? definition.roles).includes(role)
      && definitions.findIndex((other) => other.table === definition.table && other.titleKey === definition.titleKey) === index);
    return groupOrder.map((group) => ({
      ...group,
      reports: accessible.filter((definition) => reportGroups[definition.key] === group.key),
    })).filter((group) => group.reports.length > 0);
  }, [role]);

  const reportQuery = useQuery({
    queryKey: ['report-data', mosqueId, role, selected?.table, selected?.titleKey],
    queryFn: () => {
      if (!selected) throw new Error(t('reportLoadFailed'));
      return loadReportRows(selected);
    },
    enabled: Boolean(selected && mosqueId),
  });
  const reportRows = reportQuery.data;
  const reportError = reportQuery.error instanceof Error ? reportQuery.error.message : reportQuery.isError ? t('reportLoadFailed') : '';
  const loadingReport = reportQuery.isLoading;

  function openReport(definition: ResourceDefinition) {
    setSelected(definition);
    setPage(0);
  }

  function closeReport() {
    setSelected(null);
  }

  function exportExcel() {
    if (!selected || !reportRows) return;
    const columns = selected.columns;
    const sheetRows = [
      [t(selected.titleKey)],
      [t('reportGenerated'), new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-PK', { dateStyle: 'medium' }).format(new Date())],
      [t('totalRecords'), reportRows.length],
      [],
      columns.map((column) => t(column.labelKey)),
      ...reportRows.map((row) => columns.map((column) => {
        const value = row[column.key];
        if (typeof value === 'string') return demo ? localizeDemoText(value, locale) : value;
        return value === null || value === undefined ? '' : value;
      })),
    ];
    const file = createExcelFile(sheetRows);
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selected.key}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function printReport() {
    setPrinting(true);
    window.requestAnimationFrame(() => window.print());
  }

  const measureField = selected ? measureFields[selected.key] : undefined;
  const measureTotal = measureField && reportRows
    ? reportRows.reduce((sum, row) => sum + (Number(row[measureField]) || 0), 0)
    : null;
  const reportPageRows = reportRows?.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) ?? [];
  const mosqueName = mosques.find((mosque) => mosque.id === mosqueId)?.name ?? '';

  return <Box className="page-enter report-dashboard">
    <PageHeading title={t('reports')} description={t('reportsDescription')} />
    {groups.length === 0 ? <Alert severity="info">{t('noReportsAvailable')}</Alert>
      : <Stack spacing={1.5}>
        {groups.map((group) => <Accordion key={group.key} defaultExpanded disableGutters variant="outlined" sx={{ borderRadius: '16px !important', overflow: 'hidden', '&:before': { display: 'none' } }}>
          <AccordionSummary expandIcon={<ExpandMoreRounded />}>
            <Stack direction="row" alignItems="center" spacing={1.25} minWidth={0}>
              <Box color="primary.main" display="flex">{group.icon}</Box>
              <Typography fontWeight={750}>{t(group.key)}</Typography>
              <Chip size="small" label={group.reports.length} />
            </Stack>
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 0 }}>
            <Grid container spacing={1.5}>
              {group.reports.map((definition) => <Grid key={`${definition.table}:${definition.titleKey}`} size={{ xs: 12, sm: 6, lg: 4 }}>
                <Card variant="outlined" sx={{ height: '100%', borderRadius: 3 }}>
                  <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.25, p: { xs: 1.75, sm: 2.25 } }}>
                    <Typography variant="h6" fontWeight={750} fontSize={{ xs: 16, sm: 18 }}>{t(definition.titleKey)}</Typography>
                    <Typography variant="body2" color="text.secondary" flex={1}>{t(definition.descriptionKey)}</Typography>
                    <Button fullWidth variant="contained" startIcon={<VisibilityRounded />} onClick={() => openReport(definition)}>
                      {t('viewReport')}
                    </Button>
                  </CardContent>
                </Card>
              </Grid>)}
            </Grid>
          </AccordionDetails>
        </Accordion>)}
      </Stack>}

    <Dialog
      open={Boolean(selected)}
      onClose={closeReport}
      fullWidth
      maxWidth="xl"
      className="report-print-root"
      slotProps={{ paper: { sx: { maxHeight: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 64px)' } } } }}
    >
      <DialogTitle className="report-print-screen">
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
          <Box>
            <Typography variant="h6" fontWeight={750}>{selected ? t(selected.titleKey) : ''}</Typography>
            <Typography variant="body2" color="text.secondary">{mosqueName} · {t('reportGenerated')}: {new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-PK', { dateStyle: 'medium' }).format(new Date())}</Typography>
          </Box>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button size="small" variant="outlined" startIcon={<DownloadRounded />} disabled={!reportRows || loadingReport} onClick={exportExcel}>{t('downloadExcel')}</Button>
            <Button size="small" variant="outlined" startIcon={<PictureAsPdfRounded />} disabled={!reportRows || loadingReport} onClick={printReport}>{t('downloadPdf')}</Button>
          </Stack>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ p: { xs: 1.25, sm: 2 } }}>
        {loadingReport && <Box minHeight={180} display="grid" sx={{ placeItems: 'center' }}><CircularProgress /></Box>}
        {reportError && <Alert severity="error">{reportError}</Alert>}
        {!loadingReport && !reportError && selected && !mosqueId && <Alert severity="warning">{t('selectMosqueFirst')}</Alert>}
        {!loadingReport && !reportError && reportRows && selected && <>
          <Stack className="report-print-screen" direction="row" spacing={1} flexWrap="wrap" mb={1.5}>
            <Chip label={`${t('totalRecords')}: ${reportRows.length.toLocaleString(locale === 'ur' ? 'ur-PK' : 'en-PK')}`} />
            {measureTotal !== null && <Chip label={`${t('reportTotal')}: ${new Intl.NumberFormat(locale === 'ur' ? 'ur-PK' : 'en-PK', { style: 'currency', currency: import.meta.env.VITE_CURRENCY || 'PKR', maximumFractionDigits: 2 }).format(measureTotal)}`} />}
          </Stack>
          {reportRows.length === 0 ? <Alert severity="info">{t('reportEmpty')}</Alert> : <>
            <TableContainer className="report-print-screen report-screen-table" sx={{ maxHeight: '58vh', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
              <Table size="small" stickyHeader>
                <TableHead><TableRow>{selected.columns.map((column) => <TableCell key={column.key} sx={{ fontWeight: 750 }}>{t(column.labelKey)}</TableCell>)}</TableRow></TableHead>
                <TableBody>{reportPageRows.map((row, index) => <TableRow key={String(row[selected.idField] ?? index)} hover>
                  {selected.columns.map((column) => <TableCell key={column.key} sx={{ whiteSpace: 'nowrap' }}>{cellValue(row[column.key], locale, demo, t)}</TableCell>)}
                </TableRow>)}</TableBody>
              </Table>
            </TableContainer>
            <Box className="report-print-screen">
              <TablePagination
                component="div"
                count={reportRows.length}
                page={page}
                onPageChange={(_, nextPage) => setPage(nextPage)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
                rowsPerPageOptions={[10, 25, 50, 100]}
                labelRowsPerPage={t('rows')}
              />
            </Box>
            {printing && <Box className="report-print-all">
              <Typography variant="h6" fontWeight={750} mb={1}>{selected ? t(selected.titleKey) : ''}</Typography>
              <Typography variant="body2" mb={1}>{mosqueName} · {t('totalRecords')}: {reportRows.length}</Typography>
              <Table size="small">
                <TableHead><TableRow>{selected.columns.map((column) => <TableCell key={column.key}>{t(column.labelKey)}</TableCell>)}</TableRow></TableHead>
                <TableBody>{reportRows.map((row, index) => <TableRow key={String(row[selected.idField] ?? index)}>
                  {selected.columns.map((column) => <TableCell key={column.key}>{cellValue(row[column.key], locale, demo, t)}</TableCell>)}
                </TableRow>)}</TableBody>
              </Table>
            </Box>}
          </>}
        </>}
      </DialogContent>
      <DialogActions className="report-print-screen"><Button onClick={closeReport}>{t('close')}</Button></DialogActions>
    </Dialog>
    <GlobalStyles styles={{
      '.report-print-all': { display: 'none' },
      '@page': { size: 'landscape', margin: '10mm' },
      '@media print': {
        'body *': { visibility: 'hidden !important' },
        '.report-print-root, .report-print-root *': { visibility: 'visible !important' },
        '.report-print-root': { position: 'absolute !important', inset: '0 !important', width: '100% !important', display: 'block !important' },
        '.report-print-root .MuiDialog-container': { display: 'block !important', height: 'auto !important' },
        '.report-print-root .MuiDialog-paper': { width: '100% !important', maxWidth: 'none !important', maxHeight: 'none !important', margin: '0 !important', overflow: 'visible !important', boxShadow: 'none !important' },
        '.report-print-root .MuiDialogContent-root': { overflow: 'visible !important', padding: '0 !important' },
        '.report-print-root .report-print-screen': { display: 'none !important' },
        '.report-print-root .report-print-all': { display: 'block !important' },
        '.MuiBackdrop-root': { display: 'none !important' },
        'tr': { breakInside: 'avoid' },
      },
    }} />
  </Box>;
}
