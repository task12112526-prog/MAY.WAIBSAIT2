import { useState, type FormEvent } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PageHeading from '../../components/PageHeading';
import { useI18n } from '../../i18n';
import { useAuth } from '../auth/AuthProvider';
import { useMosqueScope } from '../mosques/MosqueScope';
import { isLocalDemoEnabled, localDemoList, localDemoSave } from '../../services/localDemo';
import { requireSupabaseConfig, supabase } from '../../lib/supabase';

type FeedbackCategory = 'imam_staff' | 'mosque_administration' | 'committee' | 'other';
type FeedbackStatus = 'open' | 'in_review' | 'resolved';
type Feedback = {
  id: string;
  mosque_id: string;
  created_by: string;
  author_role: string;
  category: FeedbackCategory;
  subject: string;
  message: string;
  recipient_role: 'committee' | 'mosque_manager';
  recipient_user_id: string | null;
  status: FeedbackStatus;
  response: string | null;
  responded_at: string | null;
  created_at: string;
};

const categories: FeedbackCategory[] = ['imam_staff', 'mosque_administration', 'committee', 'other'];
const statuses: FeedbackStatus[] = ['open', 'in_review', 'resolved'];

function FeedbackCard({
  row, mosqueName, role, userId, isAdmin, locale, t, busy, onRespond,
}: {
  row: Feedback;
  mosqueName: string;
  role: string;
  userId: string;
  isAdmin: boolean;
  locale: string;
  t: (key: string) => string;
  busy: boolean;
  onRespond: (values: { id: string; mosqueId: string; response: string; status: FeedbackStatus }) => void;
}) {
  const [response, setResponse] = useState(row.response ?? '');
  const [status, setStatus] = useState<FeedbackStatus>(row.status);
  const canRespond = isAdmin || (row.recipient_role === role
    && (!row.recipient_user_id || row.recipient_user_id === userId));
  const recipientLabel = row.recipient_role === 'committee' && row.recipient_user_id
    ? t('feedbackCommitteeSupervisor')
    : t(row.recipient_role);

  function submitResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onRespond({ id: row.id, mosqueId: row.mosque_id, response, status });
  }

  return <Card variant="outlined">
    <CardContent>
      <Stack spacing={1.5}>
        <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
          <Typography variant="h6" fontWeight={750} flex={1}>{row.subject}</Typography>
          <Chip size="small" label={t(`feedbackStatus_${row.status}`)} color={row.status === 'resolved' ? 'success' : 'default'} />
        </Box>
        <Typography variant="body2" color="text.secondary">
          {t(`feedbackCategory_${row.category}`)} · {t('feedbackByRole')}: {t(row.author_role)}
          {' · '}{t('feedbackAssignedTo')}: {recipientLabel}
          {mosqueName ? ` · ${mosqueName}` : ''}
        </Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.message}</Typography>
        <Typography variant="caption" color="text.secondary">
          {new Date(row.created_at).toLocaleString(locale === 'ur' ? 'ur-PK' : 'en-PK')}
        </Typography>
        {row.response && <Alert severity="info">
          <Typography fontWeight={700}>{t('feedbackResponse')}</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.response}</Typography>
          {row.responded_at && <Typography variant="caption">{new Date(row.responded_at).toLocaleString(locale === 'ur' ? 'ur-PK' : 'en-PK')}</Typography>}
        </Alert>}
        {canRespond && <Box component="form" onSubmit={submitResponse}>
          <Stack spacing={1.5}>
            <TextField
              select
              size="small"
              label={t('feedbackStatus')}
              value={status}
              onChange={(event) => setStatus(event.target.value as FeedbackStatus)}
            >
              {statuses.map((value) => <MenuItem key={value} value={value}>{t(`feedbackStatus_${value}`)}</MenuItem>)}
            </TextField>
            <TextField
              multiline
              minRows={2}
              maxRows={6}
              label={t('feedbackResponse')}
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              inputProps={{ maxLength: 3000 }}
              helperText={`${response.length}/3000`}
            />
            <Button type="submit" variant="contained" disabled={busy || (!response.trim() && status === row.status)}>
              {t('sendFeedbackResponse')}
            </Button>
          </Stack>
        </Box>}
      </Stack>
    </CardContent>
  </Card>;
}

export default function FeedbackPage() {
  const { t, locale } = useI18n();
  const { role, session } = useAuth();
  const { mosqueId, mosques } = useMosqueScope();
  const cache = useQueryClient();
  const demo = isLocalDemoEnabled();
  const isAdmin = role === 'admin';
  const [category, setCategory] = useState<FeedbackCategory>('mosque_administration');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);

  const feedbackQuery = useQuery<Feedback[]>({
    queryKey: ['masjid-feedback', mosqueId, role, demo],
    enabled: isAdmin || Boolean(mosqueId),
    queryFn: async () => {
      if (demo) {
        const rows = localDemoList('masjid_feedback', {
          page: 0, pageSize: 1000, search: '', sortBy: 'created_at', sortDirection: 'desc',
          searchFields: [], mosqueId: isAdmin ? undefined : mosqueId,
        }).rows as Feedback[];
        return rows.filter((row) => isAdmin || role === 'committee'
          || row.created_by === session?.user.id
          || row.recipient_role === role);
      }
      requireSupabaseConfig();
      let query = supabase.from('masjid_feedback').select('*').order('created_at', { ascending: false });
      if (!isAdmin) query = query.eq('mosque_id', mosqueId);
      const { data, error } = await query.returns<Feedback[]>();
      if (error) throw error;
      return data ?? [];
    },
  });

  const submitFeedback = useMutation({
    mutationFn: async () => {
      if (!role || !mosqueId || !subject.trim() || subject.trim().length > 160
        || !message.trim() || message.trim().length > 3000) {
        throw new Error('feedbackRequired');
      }
      if (demo) {
        localDemoSave('masjid_feedback', 'id', null, {
          mosque_id: mosqueId, created_by: session?.user.id, author_role: role, category,
          subject: subject.trim(), message: message.trim(),
          recipient_role: category === 'imam_staff' || category === 'mosque_administration' ? 'committee' : 'mosque_manager',
          recipient_user_id: null,
          status: 'open', response: null, responded_by: null, responded_at: null,
        });
        return;
      }
      requireSupabaseConfig();
      const { error } = await supabase.from('masjid_feedback').insert({
        mosque_id: mosqueId, category, subject: subject.trim(), message: message.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setSubject('');
      setMessage('');
      setFormError('');
      setSaved(true);
      await cache.invalidateQueries({ queryKey: ['masjid-feedback'] });
    },
    onError: (reason: unknown) => {
      setSaved(false);
      setFormError(reason instanceof Error ? reason.message : t('unexpectedError'));
    },
  });

  const respond = useMutation({
    mutationFn: async (values: { id: string; mosqueId: string; response: string; status: FeedbackStatus }) => {
      if (values.response.trim().length > 3000) throw new Error('feedbackResponseTooLong');
      if (demo) {
        localDemoSave('masjid_feedback', 'id', values.id, {
          mosque_id: values.mosqueId,
          response: values.response.trim() || null,
          status: values.status,
        });
        return;
      }
      requireSupabaseConfig();
      const { data, error } = await supabase.from('masjid_feedback')
        .update({ response: values.response.trim() || null, status: values.status })
        .eq('id', values.id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('feedbackNoLongerAvailable');
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['masjid-feedback'] }),
  });

  const mosqueNames = new Map(mosques.map((mosque) => [mosque.id, mosque.name]));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setFormError('');
    submitFeedback.mutate();
  }

  return <Stack spacing={2.5} className="page-enter">
    <PageHeading title={t('feedback')} description={t('feedbackDescription')} />
    <Alert severity="info">{t('feedbackRoutingNotice')}</Alert>
    {formError && <Alert severity="error">{formError === 'feedbackRequired' ? t(formError) : formError}</Alert>}
    {saved && <Alert severity="success">{t('feedbackSubmitted')}</Alert>}
    {feedbackQuery.error && <Alert severity="error">{feedbackQuery.error.message}</Alert>}
    {respond.error && <Alert severity="error">{respond.error.message === 'feedbackResponseTooLong' || respond.error.message === 'feedbackNoLongerAvailable'
      ? t(respond.error.message) : respond.error.message}</Alert>}

    <Card variant="outlined">
      <CardContent>
        <Box component="form" onSubmit={submit}>
          <Stack spacing={2}>
            <Typography variant="h6" fontWeight={750}>{t('sendFeedback')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('feedbackSelectedMosque')}: {mosques.find((mosque) => mosque.id === mosqueId)?.name ?? t('selectMosqueFirst')}
            </Typography>
            <TextField
              select
              required
              label={t('feedbackCategory')}
              value={category}
              onChange={(event) => setCategory(event.target.value as FeedbackCategory)}
            >
              {categories.map((value) => <MenuItem key={value} value={value}>{t(`feedbackCategory_${value}`)}</MenuItem>)}
            </TextField>
            <TextField
              required
              label={t('feedbackSubject')}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              inputProps={{ maxLength: 160 }}
            />
            <TextField
              required
              multiline
              minRows={4}
              maxRows={10}
              label={t('feedbackMessage')}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              inputProps={{ maxLength: 3000 }}
              helperText={`${message.length}/3000`}
            />
            <Button type="submit" variant="contained" disabled={submitFeedback.isPending || !mosqueId}>
              {t('sendFeedback')}
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>

    <Typography variant="h5" fontWeight={750}>{t('feedbackHistory')}</Typography>
    {feedbackQuery.isLoading ? <Typography>{t('loading')}</Typography>
      : feedbackQuery.data?.length
        ? <Stack spacing={1.5}>{feedbackQuery.data.map((row) => <FeedbackCard
          key={row.id}
          row={row}
          mosqueName={isAdmin ? mosqueNames.get(row.mosque_id) ?? '' : ''}
          role={role ?? ''}
          userId={session?.user.id ?? ''}
          isAdmin={isAdmin}
          locale={locale}
          t={t}
          busy={respond.isPending}
          onRespond={(values) => respond.mutate(values)}
        />)}</Stack>
        : <Alert severity="info">{t('feedbackEmpty')}</Alert>}
  </Stack>;
}
