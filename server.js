 const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
const PORT = process.env.PORT || 3000;

app.get('/api/weather', async (req, res) => {
  try {
    const city = req.query.city;
    if (!city) return res.status(400).json({ error: 'City required' });

    // 1. Get lat/lon - this part already works
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const geoRes = await fetch(geoUrl, { headers: { 'User-Agent': 'weather-app/1.0' } });
    const geo = await geoRes.json();

    if (!geo.results || geo.results.length === 0) {
      return res.status(404).json({ error: 'City not found' });
    }

    const lat = geo.results[0].latitude;
    const lon = geo.results[0].longitude;

    // 2. Get weather from wttr.in - NOT Open-Meteo, so no rate-limit
    const wUrl = `https://wttr.in/${lat},${lon}?format=j1`;
    const wRes = await fetch(wUrl, { headers: { 'User-Agent': 'weather-app/1.0' } });
    const w = await wRes.json();

    const curr = w.current_condition[0];

    res.json({
      city: geo.results[0].name,
      country: geo.results[0].country,
      temperature: Number(curr.temp_C),
      windspeed: Number(curr.windspeedKmph),
      time: curr.observation_time,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));