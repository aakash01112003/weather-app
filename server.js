const express = require('express');
const app = express();

// Serve the web page from the public folder
app.use(express.static('public'));

// Our own API: /api/weather?city=London
app.get('/api/weather', async (req, res) => {
  try {
    const city = req.query.city;
    if (!city) return res.status(400).json({ error: 'City is required' });

    // Step A: turn the city name into latitude and longitude
    const geoUrl = 'https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city);
    //const geoRes = await fetch(geoUrl);
    const geoRes = await fetch(geoUrl, { headers: { 'User-Agent': 'weather-app/1.0' } });
    const geo = await geoRes.json();
    console.log('GEO_RESPONSE:', JSON.stringify(geo).slice(0, 500));
    if (!geo.results) return res.status(404).json({ error: 'City not found' });
    const place = geo.results[0];

    // Step B: ask for the current weather at that location
    const wUrl = 'https://api.open-meteo.com/v1/forecast?current_weather=true&latitude=' + place.latitude + '&longitude=' + place.longitude;
    //const wRes = await fetch(wUrl);
    const wRes = await fetch(wUrl, { headers: { 'User-Agent': 'weather-app/1.0' } });
    const w = await wRes.json();
    console.log('WEATHER_RESPONSE:', JSON.stringify(w).slice(0, 500));

    // Step C: send a simple answer back to the web page
    res.json({
      city: place.name,
      country: place.country,
      temperature: w.current_weather.temperature,
      windspeed: w.current_weather.windspeed
    });
    } catch (err) {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
}
   
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Running on port ' + PORT));