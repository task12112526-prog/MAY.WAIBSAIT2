import { useState, type ReactNode } from 'react';
import {
  AccountBalanceRounded, AccountBalanceWalletRounded, ArticleRounded, AssignmentRounded, BadgeRounded,
  AccountTreeRounded, AssessmentRounded, CalendarMonthRounded, CampaignRounded, DashboardRounded, GroupsRounded,
  FeedbackRounded, GavelRounded, HomeWorkRounded, LogoutRounded, MenuRounded, MosqueRounded, PeopleAltRounded,
  PaymentsRounded, PersonAddAltRounded, PlaceRounded, ReceiptLongRounded, RequestQuoteRounded, ScheduleRounded, SearchRounded,
  VolunteerActivismRounded, WaterDropRounded, WorkHistoryRounded,
} from '@mui/icons-material';
import {
  Alert, AppBar, Autocomplete, Avatar, Box, Button, Dialog, DialogContent, DialogTitle, Divider, Drawer, IconButton, List,
  ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Toolbar, Tooltip, Typography,
  TextField, useMediaQuery, useTheme,
} from '@mui/material';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useAuth } from '../features/auth/AuthProvider';
import { disableLocalDemo, enableLocalDemo, isLocalDemoEnabled, localizeDemoText } from '../services/localDemo';
import type { AppRole } from '../types';
import { useQueryClient } from '@tanstack/react-query';
import { useMosqueScope, type MosqueOption } from '../features/mosques/MosqueScope';

type NavItem = { path: string; label: string; icon: ReactNode; roles: AppRole[] };
type NavGroup = { title: string; items: NavItem[] };
const allStaff: AppRole[] = ['admin', 'mosque_manager'];
const finance: AppRole[] = ['admin', 'mosque_manager', 'accountant'];
const property: AppRole[] = ['admin', 'mosque_manager', 'property_manager'];
const community: AppRole[] = ['admin', 'mosque_manager', 'imam', 'committee'];
const allRoles: AppRole[] = ['admin', 'mosque_manager', 'accountant', 'property_manager', 'imam', 'committee', 'tenant', 'worshipper'];

const navGroups: NavGroup[] = [
  { title: 'operations', items: [
    { path: '/', label: 'dashboard', icon: <DashboardRounded />, roles: allRoles },
    { path: '/forms', label: 'allForms', icon: <AssignmentRounded />, roles: allRoles },
    { path: '/reports', label: 'reports', icon: <AssessmentRounded />, roles: allRoles },
    { path: '/staff', label: 'staff', icon: <BadgeRounded />, roles: allStaff },
    { path: '/staff-interviews', label: 'staffInterviews', icon: <WorkHistoryRounded />, roles: allStaff },
    { path: '/mosques', label: 'mosqueRegistry', icon: <AccountTreeRounded />, roles: allStaff },
    { path: '/committees', label: 'mosqueCommittees', icon: <GroupsRounded />, roles: allStaff },
    { path: '/properties', label: 'properties', icon: <HomeWorkRounded />, roles: property },
    { path: '/tenants', label: 'tenants', icon: <PeopleAltRounded />, roles: property },
    { path: '/leases', label: 'leases', icon: <RequestQuoteRounded />, roles: [...property, 'tenant'] },
    { path: '/rent-dues', label: 'rentDues', icon: <PaymentsRounded />, roles: [...property, 'tenant'] },
    { path: '/rent-payments', label: 'rentPaid', icon: <ReceiptLongRounded />, roles: [...property, 'tenant', 'accountant'] },
    { path: '/staff-benefits', label: 'staffBenefits', icon: <BadgeRounded />, roles: allStaff },
    { path: '/utilities', label: 'utilities', icon: <WaterDropRounded />, roles: [...property, 'tenant'] },
    { path: '/maintenance', label: 'maintenance', icon: <WorkHistoryRounded />, roles: [...property, 'tenant'] },
  ] },
  { title: 'finance', items: [
    { path: '/banking', label: 'banking', icon: <AccountBalanceRounded />, roles: finance },
    { path: '/transactions', label: 'transactions', icon: <AccountBalanceWalletRounded />, roles: finance },
    { path: '/donations', label: 'donations', icon: <VolunteerActivismRounded />, roles: finance },
    { path: '/staff-payments', label: 'staffPayments', icon: <PaymentsRounded />, roles: finance },
  ] },
  { title: 'community', items: [
    { path: '/feedback', label: 'feedback', icon: <FeedbackRounded />, roles: allRoles },
    { path: '/prayer-times', label: 'prayer-times', icon: <ScheduleRounded />, roles: allRoles },
    { path: '/attendance', label: 'attendance', icon: <GroupsRounded />, roles: community },
    { path: '/worshippers', label: 'worshippers', icon: <PeopleAltRounded />, roles: community },
    { path: '/programs', label: 'programs', icon: <CalendarMonthRounded />, roles: community },
    { path: '/registrations', label: 'registrations', icon: <AssignmentRounded />, roles: [...community, 'worshipper'] },
    { path: '/bookings', label: 'bookings', icon: <PlaceRounded />, roles: allRoles.filter((role) => role !== 'committee') },
    { path: '/announcements', label: 'announcements', icon: <CampaignRounded />, roles: [...allStaff, 'imam', 'committee'] },
    { path: '/tenant-notices', label: 'tenantNotices', icon: <ArticleRounded />, roles: [...property, 'tenant'] },
    { path: '/legal-matters', label: 'legalMatters', icon: <GavelRounded />, roles: ['admin', 'mosque_manager'] },
  ] },
  { title: 'administration', items: [
    { path: '/members', label: 'memberAccounts', icon: <PersonAddAltRounded />, roles: ['admin'] },
  ] },
];

function WorkspaceSidebar({ onNavigate }: { onNavigate: () => void }) {
  const { role } = useAuth();
  const { t, locale } = useI18n();
  const { mosqueId, mosques, isLoading: mosquesLoading, setMosqueId } = useMosqueScope();
  const demo = isLocalDemoEnabled();
  const queryClient = useQueryClient();
  const [mosqueSearchOpen, setMosqueSearchOpen] = useState(false);
  const [mosqueSearch, setMosqueSearch] = useState('');
  const visibleGroups = navGroups
    .map((group) => ({ ...group, items: group.items.filter((item) =>
      role && item.roles.includes(role)
      && (item.path === '/' || item.path === '/forms' || item.path === '/reports' || item.path === '/feedback' || item.path === '/members')) }))
    .filter((group) => group.items.length);
  const selectedMosque = mosques.find((mosque) => mosque.id === mosqueId) ?? null;

  function mosqueLocation(mosque: MosqueOption) {
    const areaPath = locale === 'ur' ? mosque.area_path_ur || mosque.area_path_en : mosque.area_path_en || mosque.area_path_ur;
    return [mosque.mosque_code, mosque.address ? localizeDemoText(mosque.address, demo ? locale : 'en') : null, areaPath]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(' · ');
  }

  function chooseMosque(mosque: MosqueOption) {
      setMosqueId(mosque.id);
      void queryClient.invalidateQueries();
      setMosqueSearchOpen(false);
      setMosqueSearch('');
      onNavigate();
  }

  return <Box sx={{ width: 276, height: '100%', display: 'flex', flexDirection: 'column', color: '#edf2fa', background: 'linear-gradient(165deg, #1d385f 0%, #142b4b 58%, #10213b 100%)' }}>
    <Box px={2.5} py={2.5}>
      <Box display="flex" alignItems="center" gap={1.35}>
        <Box sx={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 2.5, color: '#f0d18a', bgcolor: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.14)' }}><MosqueRounded /></Box>
        <Box><Typography fontWeight={800} lineHeight={1.2}>{t('brand')}</Typography><Typography variant="caption" sx={{ color: 'rgba(237,242,250,.64)' }}>{t('tagline')}</Typography></Box>
      </Box>
    </Box>
    <Divider sx={{ borderColor: 'rgba(237,246,241,.12)' }} />
    {mosques.length > 0 && <Box sx={{ px: 1.5, py: 1.5 }}>
      <Button
        fullWidth
        variant="outlined"
        startIcon={<SearchRounded />}
        onClick={() => setMosqueSearchOpen(true)}
        sx={{
          justifyContent: 'flex-start',
          textAlign: 'start',
          color: '#edf2fa',
          borderColor: 'rgba(237,242,250,.32)',
          px: 1.25,
          py: 1,
          '&:hover': { borderColor: '#f0d18a', bgcolor: 'rgba(255,255,255,.07)' },
        }}
      >
        <Box minWidth={0} flex={1}>
          <Typography variant="caption" component="span" sx={{ display: 'block', color: 'rgba(237,242,250,.68)' }}>{t('selectMosque')}</Typography>
          <Typography component="span" sx={{ display: 'block', fontWeight: 700 }} noWrap>{selectedMosque?.name ?? t('searchMosque')}</Typography>
          {selectedMosque && mosqueLocation(selectedMosque) && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'rgba(237,242,250,.68)' }} noWrap>{mosqueLocation(selectedMosque)}</Typography>}
        </Box>
      </Button>
      <Dialog
        open={mosqueSearchOpen}
        onClose={() => { setMosqueSearchOpen(false); setMosqueSearch(''); }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{t('searchMosque')}</DialogTitle>
        <DialogContent>
          <Autocomplete
            autoHighlight
            options={mosques}
            value={null}
            inputValue={mosqueSearch}
            loading={mosquesLoading}
            openOnFocus
            getOptionLabel={(mosque) => localizeDemoText(mosque.name, demo ? locale : 'en')}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            filterOptions={(options, state) => {
              const search = state.inputValue.trim().toLocaleLowerCase();
              if (!search) return [];
              return options.filter((mosque) => [mosque.name, localizeDemoText(mosque.name, demo ? locale : 'en'), mosque.mosque_code, mosque.address, mosque.area_path_en, mosque.area_path_ur]
                .some((value) => value?.toLocaleLowerCase().includes(search)))
                .slice(0, 50);
            }}
            onInputChange={(_, value) => setMosqueSearch(value)}
            onChange={(_, mosque) => { if (mosque) chooseMosque(mosque); }}
            noOptionsText={mosqueSearch.trim() ? t('noMosqueMatches') : t('typeToSearchMosque')}
            loadingText={t('loading')}
            renderOption={(props, mosque) => <li {...props} key={mosque.id}>
              <Box minWidth={0}>
                <Typography fontSize={14} fontWeight={700} noWrap>{localizeDemoText(mosque.name, demo ? locale : 'en')}</Typography>
                {mosqueLocation(mosque) && <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', whiteSpace: 'normal' }}>{mosqueLocation(mosque)}</Typography>}
              </Box>
            </li>}
            renderInput={(params) => <TextField {...params} autoFocus placeholder={t('searchMosque')} />}
          />
        </DialogContent>
      </Dialog>
    </Box>}
    <Box flex={1} overflow="auto" py={1.3}>{visibleGroups.map((group) => <Box key={group.title} mb={1.6}>
      <Typography variant="overline" sx={{ color: 'rgba(237,242,250,.52)' }} px={2.7} fontWeight={750}>{t(group.title)}</Typography>
      <List disablePadding sx={{ px: 1.1, mt: 0.35 }}>{group.items.map((item) => <ListItemButton key={item.path} component={NavLink} to={item.path} onClick={onNavigate} end={item.path === '/'} sx={{ borderRadius: 2.5, my: 0.3, minHeight: 44, color: 'rgba(237,242,250,.78)', transition: 'background-color .16s ease, color .16s ease, transform .16s ease', '&:hover': { bgcolor: 'rgba(255,255,255,.08)', color: '#fff', transform: 'translateX(-2px)' }, '&.active': { bgcolor: 'rgba(240,209,138,.15)', color: '#f5dca8', boxShadow: 'inset -3px 0 #c9a04f', '& .MuiListItemIcon-root': { color: '#f0d18a' } } }}>
        <ListItemIcon sx={{ minWidth: 38, color: 'rgba(237,242,250,.62)' }}>{item.icon}</ListItemIcon><ListItemText primary={t(item.label)} primaryTypographyProps={{ fontSize: 13.5, fontWeight: 620 }} />
      </ListItemButton>)}</List>
    </Box>)}</Box>
    <Divider sx={{ borderColor: 'rgba(237,246,241,.12)' }} />
    <Typography variant="caption" sx={{ color: 'rgba(237,242,250,.62)' }} p={2}>{t(role ?? 'worshipper')}</Typography>
  </Box>;
}

export default function AppLayout({ children }: { children?: ReactNode }) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [signOutError, setSignOutError] = useState('');
  const [localDemo, setLocalDemo] = useState(isLocalDemoEnabled);
  const queryClient = useQueryClient();
  const { user, role, signOut } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const { mosques, isLoading: mosquesLoading, error: mosquesError } = useMosqueScope();
  const location = useLocation();
  const activeItem = navGroups.flatMap((group) => group.items).find((item) => item.path === location.pathname);

  async function handleSignOut() {
    setSignOutError('');
    try { await signOut(); }
    catch { setSignOutError(t('signOutFailed')); }
    setMenuAnchor(null);
  }

  function toggleLocalDemo() {
    if (localDemo) disableLocalDemo();
    else enableLocalDemo();
    setLocalDemo(!localDemo);
    window.dispatchEvent(new Event('masjid-demo-mode-changed'));
    void queryClient.invalidateQueries();
  }

  return <Box minHeight="100vh" display="flex">
    {mobile ? <Drawer variant="temporary" open={drawerOpen} onClose={() => setDrawerOpen(false)} PaperProps={{ sx: { border: 0 } }}><WorkspaceSidebar onNavigate={() => setDrawerOpen(false)} /></Drawer>
      : <Box component="aside" sx={{ width: 276, flexShrink: 0, boxShadow: '8px 0 30px rgba(13, 43, 34, .08)', zIndex: 2 }}><WorkspaceSidebar onNavigate={() => undefined} /></Box>}
    <Box flex={1} minWidth={0}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'rgba(255,255,255,.88)', backdropFilter: 'blur(18px)', boxShadow: '0 4px 24px rgba(20, 52, 39, .035)' }}>
        <Toolbar sx={{ minHeight: { xs: '64px !important', md: '68px !important' }, height: { xs: 64, md: 68 }, px: { xs: 0.75, md: 3 }, py: 0, flexWrap: 'nowrap', gap: { xs: 0.25, md: 0 } }}>
          {mobile && <IconButton aria-label="Open navigation" onClick={() => setDrawerOpen(true)}><MenuRounded /></IconButton>}
          <Box flex={1} minWidth={0} sx={{ overflow: 'hidden' }}><Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>{t('brand')}</Typography><Typography variant="subtitle1" fontWeight={700} noWrap sx={{ fontSize: { xs: 14, sm: 16 } }}>{t(activeItem?.label ?? 'dashboard')}</Typography></Box>
          <Button size="small" color="inherit" onClick={() => setLocale(locale === 'ur' ? 'en' : 'ur')} sx={{ ml: { xs: 'auto', md: 0 }, px: { xs: 0.75, sm: 1.25 }, order: { xs: 2, md: 0 } }}>{locale === 'ur' ? 'English' : 'اردو'}</Button>
          <Button size="small" variant={localDemo ? 'contained' : 'outlined'} onClick={toggleLocalDemo} sx={{ display: { xs: 'none', md: 'inline-flex' }, whiteSpace: 'nowrap' }}>
            {localDemo ? t('exitLocalDemo') : t('loadLocalDemo')}
          </Button>
          <Button
            size="small"
            color="inherit"
            aria-label={t('signOut')}
            startIcon={<LogoutRounded />}
            onClick={() => void handleSignOut()}
            sx={{ display: { xs: 'none', sm: 'inline-flex' }, minWidth: 0, px: { xs: 0.75, sm: 1.25 }, whiteSpace: 'nowrap' }}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{t('signOut')}</Box>
          </Button>
          <Tooltip title={user?.email ?? ''}><IconButton aria-label={user?.email ?? t('brand')} sx={{ ml: { xs: 0, sm: 0.5 } }} onClick={(event) => setMenuAnchor(event.currentTarget)}><Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 14 }}>{(user?.email?.[0] ?? 'م').toUpperCase()}</Avatar></IconButton></Tooltip>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
            <MenuItem disabled>{role && t(role)}</MenuItem>
            <MenuItem sx={{ display: { xs: 'flex', md: 'none' } }} onClick={() => { toggleLocalDemo(); setMenuAnchor(null); }}>{localDemo ? t('exitLocalDemo') : t('loadLocalDemo')}</MenuItem>
            <MenuItem onClick={() => void handleSignOut()}>{t('signOut')}</MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>
      <Box component="main" className="page-enter" sx={{ p: { xs: 1.5, sm: 2.5, xl: 3.5 }, maxWidth: 1660, mx: 'auto', minHeight: 'calc(100vh - 68px)', overflowX: 'hidden' }}>
        {localDemo && <Alert severity="info" sx={{ mb: 2 }}>{t('localDemoNotice')}</Alert>}
        {mosquesError && <Alert severity="error" sx={{ mb: 2 }}>{mosquesError.message}</Alert>}
        {!mosquesLoading && !mosquesError && mosques.length === 0 && <Alert severity="warning" sx={{ mb: 2 }}>{t('registerMosqueFirst')}</Alert>}
        {signOutError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSignOutError('')}>{signOutError}</Alert>}
        {children ?? <Outlet />}
      </Box>
    </Box>
  </Box>;
}
