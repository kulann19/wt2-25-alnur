const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, (error) => {
  if (error) throw error; // for example, the port is already in use
  console.log(`Server is running on http://localhost:${PORT}`);
});
