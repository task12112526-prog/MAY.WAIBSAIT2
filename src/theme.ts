import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  direction: 'rtl',
  palette: {
    mode: 'light',
    primary: { main: '#1b365d', dark: '#122744', light: '#e8eef7', contrastText: '#ffffff' },
    secondary: { main: '#bd913d', dark: '#8f6c2b', light: '#f8f0df', contrastText: '#202b28' },
    background: { default: '#f4f6fa', paper: '#ffffff' },
    text: { primary: '#1d2939', secondary: '#66758a' },
    success: { main: '#20805e' },
    warning: { main: '#a66f17' },
    error: { main: '#b64f45' },
    divider: '#e0e6ef',
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: 'Inter, "Segoe UI", Tahoma, sans-serif',
    h4: { fontWeight: 760, letterSpacing: '-0.04em', color: '#1d2939' },
    h5: { fontWeight: 740, letterSpacing: '-0.03em', color: '#1d2939' },
    h6: { fontWeight: 720, letterSpacing: '-0.02em', color: '#1d2939' },
    button: { textTransform: 'none', fontWeight: 680, letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: '#f4f6fa' },
        '::selection': { backgroundColor: '#dbe5f2', color: '#122744' },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: { styleOverrides: { root: { border: '1px solid #e0e6ef', boxShadow: '0 12px 32px rgba(24, 43, 69, .06)' } } },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          paddingInline: 17,
          minHeight: 40,
          transition: 'transform .18s ease, box-shadow .18s ease, background-color .18s ease',
          '&:hover': { transform: 'translateY(-1px)' },
        },
        containedPrimary: { boxShadow: '0 6px 16px rgba(27, 54, 93, .2)' },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 12, backgroundColor: '#fff' },
        notchedOutline: { borderColor: '#dfe4ec' },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: { color: '#53647a', fontWeight: 750, backgroundColor: '#f1f4f9' },
        root: { borderColor: '#e5e9f0' },
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 20, boxShadow: '0 24px 80px rgba(15, 35, 65, .2)' } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 14 } } },
  },
});
