const API_KEY = '2b246c85da8cf6ad3b9a2991074c5cd9';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

let currentUnit = localStorage.getItem('tempUnit') || 'metric';
let lastCity = localStorage.getItem('lastCity') || '';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
  app: $('#app'),
  searchInput: $('#searchInput'),
  searchBtn: $('#searchBtn'),
  locateBtn: $('#locateBtn'),
  unitToggle: $('#unitToggle'),
  recentSearches: $('#recentSearches'),
  dashboard: $('#dashboard'),
  loading: $('#loading'),
  errorMessage: $('#errorMessage'),
  cityName: $('#cityName'),
  currentDate: $('#currentDate'),
  currentIcon: $('#currentIcon'),
  currentTemp: $('#currentTemp'),
  currentCondition: $('#currentCondition'),
  feelsLike: $('#feelsLike'),
  humidity: $('#humidity'),
  windSpeed: $('#windSpeed'),
  pressure: $('#pressure'),
  hourlyChart: $('#hourlyChart'),
  forecastCards: $('#forecastCards'),
  particles: $('#particles'),
};

function init() {
  els.unitToggle.textContent = currentUnit === 'metric' ? '°C' : '°F';
  renderRecentSearches();

  els.searchBtn.addEventListener('click', () => searchCity());
  els.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') searchCity();
  });
  els.locateBtn.addEventListener('click', () => getUserLocation());
  els.unitToggle.addEventListener('click', () => toggleUnit());

  if (lastCity) {
    fetchWeatherByCity(lastCity);
  } else {
    getUserLocation();
  }
}

function searchCity() {
  const city = els.searchInput.value.trim();
  if (!city) return;
  els.searchInput.value = '';
  fetchWeatherByCity(city);
}

function getUserLocation() {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }
  showLoading();
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
    },
    (err) => {
      hideLoading();
      if (lastCity) {
        fetchWeatherByCity(lastCity);
      } else {
        fetchWeatherByCity('London');
      }
    }
  );
}

async function fetchWeatherByCity(city) {
  showLoading();
  try {
    const currentRes = await fetch(
      `${BASE_URL}/weather?q=${encodeURIComponent(city)}&units=${currentUnit}&appid=${API_KEY}`
    );
    if (!currentRes.ok) {
      if (currentRes.status === 404) throw new Error('City not found. Please check the spelling.');
      if (currentRes.status === 401) throw new Error('Invalid API key. Please set a valid OpenWeatherMap API key.');
      throw new Error('Failed to fetch weather data.');
    }
    const currentData = await currentRes.json();

    const forecastRes = await fetch(
      `${BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${currentUnit}&appid=${API_KEY}`
    );
    const forecastData = await forecastRes.json();

    const oneCallRes = await fetch(
      `https://api.openweathermap.org/data/2.5/onecall?lat=${currentData.coord.lat}&lon=${currentData.coord.lon}&units=${currentUnit}&exclude=minutely,alerts&appid=${API_KEY}`
    );
    let hourlyData = null;
    if (oneCallRes.ok) {
      hourlyData = await oneCallRes.json();
    }

    displayCurrentWeather(currentData);
    displayHourlyForecast(hourlyData, currentData);
    displayForecast(forecastData);
    setDynamicBackground(currentData.weather[0].main, currentData);
    addRecentSearch(currentData.name);

    localStorage.setItem('lastCity', currentData.name);
    lastCity = currentData.name;

    hideLoading();
    els.dashboard.classList.remove('hidden');
    hideError();
  } catch (err) {
    hideLoading();
    showError(err.message);
  }
}

async function fetchWeatherByCoords(lat, lon) {
  showLoading();
  try {
    const currentRes = await fetch(
      `${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${currentUnit}&appid=${API_KEY}`
    );
    if (!currentRes.ok) {
      if (currentRes.status === 401) throw new Error('Invalid API key. Please set a valid OpenWeatherMap API key.');
      throw new Error('Failed to fetch weather data.');
    }
    const currentData = await currentRes.json();

    const forecastRes = await fetch(
      `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${currentUnit}&appid=${API_KEY}`
    );
    const forecastData = await forecastRes.json();

    const oneCallRes = await fetch(
      `https://api.openweathermap.org/data/2.5/onecall?lat=${lat}&lon=${lon}&units=${currentUnit}&exclude=minutely,alerts&appid=${API_KEY}`
    );
    let hourlyData = null;
    if (oneCallRes.ok) {
      hourlyData = await oneCallRes.json();
    }

    displayCurrentWeather(currentData);
    displayHourlyForecast(hourlyData, currentData);
    displayForecast(forecastData);
    setDynamicBackground(currentData.weather[0].main, currentData);
    addRecentSearch(currentData.name);

    localStorage.setItem('lastCity', currentData.name);
    lastCity = currentData.name;

    hideLoading();
    els.dashboard.classList.remove('hidden');
    hideError();
  } catch (err) {
    hideLoading();
    showError(err.message);
  }
}

function displayCurrentWeather(data) {
  els.cityName.textContent = data.name + ', ' + data.sys.country;
  els.currentDate.textContent = formatDate(new Date());
  els.currentIcon.src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png`;
  els.currentIcon.alt = data.weather[0].description;
  els.currentTemp.textContent = formatTemp(data.main.temp);
  els.currentCondition.textContent = data.weather[0].description;
  els.feelsLike.textContent = formatTemp(data.main.feels_like);
  els.humidity.textContent = data.main.humidity + '%';
  els.windSpeed.textContent = formatSpeed(data.wind.speed);
  els.pressure.textContent = data.main.pressure + ' hPa';
}

function displayHourlyForecast(oneCallData, currentData) {
  els.hourlyChart.innerHTML = '';

  if (oneCallData && oneCallData.hourly) {
    const now = Math.floor(Date.now() / 1000);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    const todayEndUnix = Math.floor(todayEnd.getTime() / 1000);

    const todayHourly = oneCallData.hourly.filter(
      (h) => h.dt >= now && h.dt <= todayEndUnix
    ).slice(0, 24);

    if (todayHourly.length === 0) {
      els.hourlyChart.innerHTML = '<p style="color:var(--text-muted);text-align:center;width:100%">No hourly data available for today</p>';
      return;
    }

    const temps = todayHourly.map((h) => h.temp);
    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const range = maxTemp - minTemp || 1;

    todayHourly.forEach((hour, i) => {
      const time = new Date(hour.dt * 1000);
      const hourStr = i === 0 ? 'Now' : formatHour(time);
      const barHeight = ((hour.temp - minTemp) / range) * 100 + 20;

      const wrapper = document.createElement('div');
      wrapper.className = 'bar-wrapper';
      wrapper.innerHTML = `
        <span class="bar-temp-label">${formatTemp(hour.temp)}</span>
        <div class="bar" style="height: ${barHeight}%">
          <span class="bar-label">${hourStr}</span>
        </div>
      `;
      els.hourlyChart.appendChild(wrapper);

      requestAnimationFrame(() => {
        const bar = wrapper.querySelector('.bar');
        bar.style.height = barHeight + '%';
      });
    });
  } else {
    displayFallbackHourly(currentData);
  }
}

function displayFallbackHourly(currentData) {
  els.hourlyChart.innerHTML = '';
  const now = new Date();
  const baseTemp = currentData.main.temp;

  for (let i = 0; i < 8; i++) {
    const hour = new Date(now.getTime() + i * 3600000);
    const variation = Math.sin(i / 2) * 3;
    const temp = baseTemp + variation;
    const timeStr = i === 0 ? 'Now' : formatHour(hour);

    const wrapper = document.createElement('div');
    wrapper.className = 'bar-wrapper';
    wrapper.innerHTML = `
      <span class="bar-temp-label">${formatTemp(temp)}</span>
      <div class="bar" style="height: ${30 + i * 8}%">
        <span class="bar-label">${timeStr}</span>
      </div>
    `;
    els.hourlyChart.appendChild(wrapper);
  }
}

function displayForecast(data) {
  els.forecastCards.innerHTML = '';

  const dailyMap = {};
  data.list.forEach((item) => {
    const date = item.dt_txt.split(' ')[0];
    if (!dailyMap[date]) dailyMap[date] = [];
    dailyMap[date].push(item);
  });

  const today = new Date().toISOString().split('T')[0];
  const days = Object.keys(dailyMap).filter((d) => d !== today).slice(0, 5);

  if (days.length === 0) {
    els.forecastCards.innerHTML = '<p style="color:var(--text-muted);text-align:center;grid-column:1/-1">No forecast data available</p>';
    return;
  }

  days.forEach((day) => {
    const items = dailyMap[day];
    const temps = items.map((i) => i.main.temp);
    const high = Math.max(...temps);
    const low = Math.min(...temps);

    const noonItem = items.find((i) => i.dt_txt.includes('12:00:00')) || items[Math.floor(items.length / 2)];
    const icon = noonItem.weather[0].icon;
    const condition = noonItem.weather[0].description;

    const date = new Date(day + 'T12:00:00');
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });

    const card = document.createElement('div');
    card.className = 'forecast-card';
    card.innerHTML = `
      <span class="forecast-day">${dayName}</span>
      <img class="forecast-icon" src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="${condition}">
      <div class="forecast-temps">
        <span class="forecast-high">${formatTemp(high)}</span>
        <span class="forecast-low">${formatTemp(low)}</span>
      </div>
    `;
    els.forecastCards.appendChild(card);
  });
}

function setDynamicBackground(condition, data) {
  document.body.className = '';

  const isNight = data && data.sys && data.weather;
  let hour = 12;
  if (data && data.dt) {
    hour = new Date(data.dt * 1000).getHours();
  }
  const nightTime = hour < 6 || hour >= 20;

  const c = condition.toLowerCase();
  if (nightTime) {
    document.body.classList.add('night');
    createParticles('clear');
  } else if (c.includes('clear') || c.includes('sunny')) {
    document.body.classList.add('sunny');
    createParticles('sunny');
  } else if (c.includes('rain') || c.includes('drizzle')) {
    document.body.classList.add('rainy');
    createParticles('rain');
  } else if (c.includes('cloud') || c.includes('overcast')) {
    document.body.classList.add('cloudy');
    createParticles('clear');
  } else if (c.includes('snow')) {
    document.body.classList.add('snowy');
    createParticles('snow');
  } else if (c.includes('thunder') || c.includes('storm')) {
    document.body.classList.add('stormy');
    createParticles('rain');
  } else {
    document.body.classList.add('cloudy');
    createParticles('clear');
  }
}

function createParticles(type) {
  els.particles.innerHTML = '';

  if (type === 'rain') {
    for (let i = 0; i < 80; i++) {
      const drop = document.createElement('div');
      drop.className = 'rain-drop';
      drop.style.left = Math.random() * 100 + '%';
      drop.style.animationDuration = (0.5 + Math.random() * 0.5) + 's';
      drop.style.animationDelay = Math.random() * 2 + 's';
      drop.style.opacity = 0.3 + Math.random() * 0.5;
      els.particles.appendChild(drop);
    }
  } else if (type === 'snow') {
    for (let i = 0; i < 50; i++) {
      const flake = document.createElement('div');
      flake.className = 'snow-flake';
      flake.style.left = Math.random() * 100 + '%';
      flake.style.width = flake.style.height = (3 + Math.random() * 5) + 'px';
      flake.style.animationDuration = (3 + Math.random() * 4) + 's';
      flake.style.animationDelay = Math.random() * 3 + 's';
      els.particles.appendChild(flake);
    }
  }
}

function addRecentSearch(city) {
  let searches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
  searches = searches.filter((s) => s.toLowerCase() !== city.toLowerCase());
  searches.unshift(city);
  searches = searches.slice(0, 5);
  localStorage.setItem('recentSearches', JSON.stringify(searches));
  renderRecentSearches();
}

function renderRecentSearches() {
  const searches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
  els.recentSearches.innerHTML = '';
  searches.forEach((city) => {
    const chip = document.createElement('button');
    chip.className = 'chip';
    chip.textContent = city;
    chip.addEventListener('click', () => fetchWeatherByCity(city));
    els.recentSearches.appendChild(chip);
  });
}

function toggleUnit() {
  currentUnit = currentUnit === 'metric' ? 'imperial' : 'metric';
  localStorage.setItem('tempUnit', currentUnit);
  els.unitToggle.textContent = currentUnit === 'metric' ? '°C' : '°F';
  if (lastCity) fetchWeatherByCity(lastCity);
}

function formatTemp(temp) {
  const rounded = Math.round(temp);
  return rounded + '°';
}

function formatSpeed(speed) {
  const unit = currentUnit === 'metric' ? 'm/s' : 'mph';
  return Math.round(speed) + ' ' + unit;
}

function formatDate(date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatHour(date) {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
}

function showLoading() {
  els.loading.classList.add('active');
  els.dashboard.classList.add('hidden');
  hideError();
}

function hideLoading() {
  els.loading.classList.remove('active');
}

function showError(msg) {
  els.errorMessage.textContent = msg;
  els.errorMessage.classList.add('active');
}

function hideError() {
  els.errorMessage.classList.remove('active');
}

document.addEventListener('DOMContentLoaded', init);
