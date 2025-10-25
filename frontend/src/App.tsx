import { useState } from 'react';
import { Box, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import TaskForm from './components/TaskForm';
import TaskList from './components/TaskList';

function App() {
  const [refreshToken, setRefreshToken] = useState(0);

  const handleTaskCreated = () => {
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: (theme) => theme.palette.grey[100],
        display: 'flex',
        alignItems: 'stretch'
      }}
    >
      <Container maxWidth="lg">
        <Stack spacing={4} py={{ xs: 4, md: 6 }}>
          <Box textAlign="center">
            <Typography component="h1" variant="h3" fontWeight={700} gutterBottom>
              Cloud Todo
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              Manage your tasks seamlessly across devices.
            </Typography>
          </Box>
          <Grid container spacing={4} alignItems="flex-start">
            <Grid item xs={12} md={5}>
              <Paper elevation={3} sx={{ p: { xs: 3, md: 4 } }}>
                <TaskForm onTaskCreated={handleTaskCreated} />
              </Paper>
            </Grid>
            <Grid item xs={12} md={7}>
              <Paper elevation={3} sx={{ p: { xs: 3, md: 4 } }}>
                <TaskList refreshToken={refreshToken} />
              </Paper>
            </Grid>
          </Grid>
        </Stack>
      </Container>
    </Box>
  );
}

export default App;
