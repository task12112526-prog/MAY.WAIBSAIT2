import { useMemo, useState, type ReactNode } from 'react';
import {
  AddCircleOutlineRounded, AccountBalanceRounded, AssignmentRounded, BadgeRounded, MosqueRounded,
  FeedbackRounded, PeopleAltRounded, SearchRounded, VolunteerActivismRounded,
} from '@mui/icons-material';
import { Alert, Box, Button, Card, CardContent, Grid, Stack, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import PageHeading from '../../components/PageHeading';
import { useAuth } from '../auth/AuthProvider';
import { resources } from '../resources/definitions';
import { useI18n } from '../../i18n';
import type { AppRole } from '../../types';

type FormMenuItem = {
  titleKey: string;
  descriptionKey?: string;
  path: string;
  roles: AppRole[];
  icon: ReactNode;
  searchText?: string;
  group: FormGroup;
};

type FormGroup = 'administration' | 'staffGroup' | 'propertyRentalsGroup' | 'finance' | 'operations' | 'community';

const groupOrder: FormGroup[] = [
  'administration',
  'staffGroup',
  'propertyRentalsGroup',
  'finance',
  'operations',
  'community',
];

const resourcePaths: Record<string, string> = {
  'bank-accounts': '/banking?tab=1&new=1',
  'bank-transactions': '/banking?tab=2&new=1',
  'bank-cheques': '/banking?tab=3&new=1',
  staff: '/staff?new=1',
  properties: '/properties?new=1',
  tenants: '/tenants?new=1',
  leases: '/leases?new=1',
  'rent-payments': '/rent-payments?new=1',
  'staff-payments': '/staff-payments?new=1',
  utilities: '/utilities?new=1',
  maintenance: '/maintenance?new=1',
  transactions: '/transactions?new=1',
  donations: '/donations?new=1',
  'prayer-times': '/prayer-times?new=1',
  attendance: '/attendance?new=1',
  worshippers: '/worshippers?new=1',
  programs: '/programs?new=1',
  registrations: '/registrations?new=1',
  bookings: '/bookings?new=1',
  announcements: '/announcements?new=1',
  'legal-matters': '/legal-matters?new=1',
};

const specialItems: FormMenuItem[] = [
  { titleKey: 'feedback', descriptionKey: 'feedbackDescription', path: '/feedback', roles: ['admin', 'mosque_manager', 'accountant', 'property_manager', 'imam', 'committee', 'tenant', 'worshipper'], icon: <FeedbackRounded />, group: 'community' },
  { titleKey: 'registerMosque', descriptionKey: 'mosqueRegistryDescription', path: '/mosques?new=mosque', roles: ['admin', 'mosque_manager'], icon: <MosqueRounded />, group: 'administration' },
  { titleKey: 'addAdministrativeArea', descriptionKey: 'administrativeAreasNotice', path: '/mosques?tab=areas&new=area', roles: ['admin', 'mosque_manager'], icon: <MosqueRounded />, group: 'administration' },
  { titleKey: 'recordInterview', descriptionKey: 'staffInterviewsDescription', path: '/staff-interviews', roles: ['admin', 'mosque_manager'], icon: <BadgeRounded />, group: 'staffGroup' },
  { titleKey: 'tenantNotices', descriptionKey: 'tenantNoticesDescription', path: '/tenant-notices?new=1', roles: ['admin', 'mosque_manager', 'property_manager'], icon: <AssignmentRounded />, group: 'propertyRentalsGroup' },
  { titleKey: 'createCommittee', descriptionKey: 'mosqueCommitteesDescription', path: '/committees?new=committee', roles: ['admin', 'mosque_manager'], icon: <PeopleAltRounded />, group: 'administration' },
  { titleKey: 'inviteMember', descriptionKey: 'memberAccountsDescription', path: '/members?new=invite', roles: ['admin'], icon: <PeopleAltRounded />, group: 'administration' },
  { titleKey: 'recordTransfer', descriptionKey: 'transferIsRecordOnly', path: '/banking?tab=4', roles: ['admin', 'mosque_manager', 'accountant'], icon: <AccountBalanceRounded />, group: 'finance' },
  { titleKey: 'reconciliation', descriptionKey: 'bankPrivacyNotice', path: '/banking?tab=5', roles: ['admin', 'mosque_manager', 'accountant'], icon: <AccountBalanceRounded />, group: 'finance' },
];

const resourceGroups: Record<string, FormGroup> = {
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

export default function FormsPage() {
  const { t } = useI18n();
  const { role } = useAuth();
  const [search, setSearch] = useState('');
  const items = useMemo<FormMenuItem[]>(() => [
    ...Object.values(resources)
      .filter((definition, index, list) => definition.fields.length > 0
        && list.findIndex((other) => other.key === definition.key) === index
        && (definition.createRoles ?? definition.roles).some((allowed) => allowed === role)
        && resourcePaths[definition.key])
      .map((definition) => ({
        titleKey: definition.titleKey,
        descriptionKey: definition.descriptionKey,
        path: resourcePaths[definition.key],
        roles: definition.createRoles ?? definition.roles,
        icon: definition.key.startsWith('bank-') ? <AccountBalanceRounded />
          : definition.key === 'donations' ? <VolunteerActivismRounded />
            : definition.key === 'registrations' ? <AssignmentRounded />
              : definition.key === 'worshippers' ? <PeopleAltRounded />
                : <AddCircleOutlineRounded />,
        searchText: `${definition.titleKey} ${definition.table}`,
        group: resourceGroups[definition.key],
      })),
    ...specialItems.filter((item) => item.roles.includes(role as AppRole)),
  ], [role]);
  const filtered = items.filter((item) => {
    const term = search.trim().toLocaleLowerCase();
    return !term || `${t(item.titleKey)} ${item.descriptionKey ? t(item.descriptionKey) : ''} ${item.searchText ?? ''}`
      .toLocaleLowerCase().includes(term);
  });
  const groupedItems = groupOrder
    .map((group) => ({ group, items: filtered.filter((item) => item.group === group) }))
    .filter(({ items: groupItems }) => groupItems.length > 0);

  return <Box className="page-enter">
    <PageHeading title={t('allForms')} description={t('allFormsDescription')} />
    <Stack spacing={2}>
      <TextField
        fullWidth
        size="small"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t('searchForms')}
        slotProps={{ input: { startAdornment: <SearchRounded fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> } }}
      />
      {filtered.length === 0 ? <Alert severity="info">{t('noFormsFound')}</Alert>
        : <Stack spacing={3}>
          {groupedItems.map(({ group, items: groupItems }) => <Box key={group}>
            <Typography variant="h6" fontWeight={750} sx={{ mb: 1.5 }}>{t(group)}</Typography>
            <Grid container spacing={1.8}>
              {groupItems.map((item) => <Grid key={`${item.titleKey}:${item.path}`} size={{ xs: 12, sm: 6, lg: 4 }}>
                <Card variant="outlined" sx={{ height: '100%', borderRadius: 3 }}>
                  <CardContent sx={{
                    height: '100%', p: { xs: 1.5, sm: 2.5 },
                    display: 'grid', alignItems: { xs: 'start', sm: 'stretch' }, gap: { xs: 1.25, sm: 1 },
                    gridTemplateColumns: { xs: '32px minmax(0, 1fr)', sm: '1fr' },
                  }}>
                    <Box color="primary.main" sx={{ gridColumn: { xs: 1, sm: 'auto' }, gridRow: { xs: 1, sm: 'auto' } }}>{item.icon}</Box>
                    <Box minWidth={0} sx={{ gridColumn: { xs: 2, sm: 'auto' }, gridRow: { xs: 1, sm: 'auto' } }}>
                      <Typography variant="h6" fontWeight={750} fontSize={{ xs: 16, sm: 20 }}>{t(item.titleKey)}</Typography>
                      {item.descriptionKey && <Typography variant="body2" color="text.secondary" sx={{
                        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: { xs: 2, sm: 'unset' },
                        overflow: 'hidden', lineHeight: 1.55, mt: { xs: 0.25, sm: 0.5 },
                      }}>{t(item.descriptionKey)}</Typography>}
                    </Box>
                    <Button component={Link} to={item.path} variant="contained" size="small" startIcon={<AddCircleOutlineRounded />}
                      sx={{
                        minHeight: 44, whiteSpace: 'nowrap',
                        gridColumn: { xs: '1 / -1', sm: 'auto' },
                        gridRow: { xs: 2, sm: 'auto' },
                        width: { xs: '100%', sm: 'auto' },
                      }}>
                      {t('startForm')}
                    </Button>
                  </CardContent>
                </Card>
              </Grid>)}
            </Grid>
          </Box>)}
        </Stack>}
    </Stack>
  </Box>;
}
