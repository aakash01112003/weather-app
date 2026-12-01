const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const USER_AGENT = 'weather-app/1.0 (https://github.com/weather-app)';

app.use(express.static(path.join(__dirname, 'public')));

async function fetchJson(url, timeoutMs = 8000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}: ${text.slice(0, 200)}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON from ${new URL(url).hostname}: ${text.slice(0, 200)}`);
  }
}

const weatherProviders = [
  {
    name: 'open-meteo',
    async fetch(lat, lon) {
      const data = await fetchJson(
        `https://api.open-meteo.com/v1/forecast?current_weather=true&latitude=${lat}&longitude=${lon}`
      );
      if (!data.current_weather) throw new Error('Missing current_weather');
      return {
        temperature: Number(data.current_weather.temperature),
        windspeed: Number(data.current_weather.windspeed),
        time: data.current_weather.time,
      };
    },
  },
  {
    name: 'met.no',
    async fetch(lat, lon) {
      const data = await fetchJson(
        `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${Number(lat).toFixed(4)}&lon=${Number(lon).toFixed(4)}`
      );
      const entry = data.properties?.timeseries?.[0];
      const details = entry?.data?.instant?.details;
      if (!details) throw new Error('Missing timeseries details');
      return {
        temperature: Number(details.air_temperature),
        windspeed: Math.round(Number(details.wind_speed) * 3.6 * 10) / 10,
        time: entry.time,
      };
    },
  },
  {
    name: 'wttr.in',
    async fetch(lat, lon) {
      const data = await fetchJson(`https://wttr.in/${lat},${lon}?format=j1`);
      const curr = data.current_condition?.[0];
      if (!curr) throw new Error('Missing current_condition');
      return {
        temperature: Number(curr.temp_C),
        windspeed: Number(curr.windspeedKmph),
        time: curr.observation_time,
      };
    },
  },
];

async function getCurrentWeather(lat, lon) {
  let lastError;
  for (const provider of weatherProviders) {
    try {
      return await provider.fetch(lat, lon);
    } catch (err) {
      lastError = err;
      console.warn(`Weather provider ${provider.name} failed:`, err.message);
    }
  }
  throw lastError;
}

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/weather', async (req, res) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    if (!city) return res.status(400).json({ error: 'City required' });

    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const geo = await fetchJson(geoUrl);

    if (!geo.results || geo.results.length === 0) {
      return res.status(404).json({ error: 'City not found' });
    }

    const place = geo.results[0];
    const weather = await getCurrentWeather(place.latitude, place.longitude);

    res.json({
      city: place.name,
      country: place.country || '',
      temperature: weather.temperature,
      windspeed: weather.windspeed,
      time: weather.time,
    });
  } catch (err) {
    console.error('Weather API error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
