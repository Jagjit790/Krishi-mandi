
import { NextResponse } from "next/server";

const USER_AGENT = "KrishiSaathiMandiFinder/1.0 (student project)";

const LOCATIONIQ_BASE_URL = "https://us1.locationiq.com/v1";
const LOCATIONIQ_TIMEOUT = 15000;
const OSRM_TIMEOUT = 20000;

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_ENTRIES = 500;
const LOCATIONIQ_REQUEST_INTERVAL = 1100;

// In-memory cache for geocoding results.
const geocodeCache = new Map();

// Request queue and throttling for LocationIQ.
let lastLocationIQRequestAt = 0;
let locationIQQueue = Promise.resolve();

// --------------------------------------------------
// UTILITY FUNCTIONS
// --------------------------------------------------

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function waitForLocationIQ() {
  const request = locationIQQueue.then(async () => {
    const delay = Math.max(
      0,
      LOCATIONIQ_REQUEST_INTERVAL -
        (Date.now() - lastLocationIQRequestAt)
    );

    if (delay > 0) {
      await sleep(delay);
    }

    lastLocationIQRequestAt = Date.now();
  });

  locationIQQueue = request.catch(() => {});

  return request;
}

function getCachedValue(key) {
  const cached = geocodeCache.get(key);

  if (!cached) return null;

  if (cached.expiresAt <= Date.now()) {
    geocodeCache.delete(key);
    return null;
  }

  return cached.value;
}

function setCachedValue(key, value) {
  // Remove expired entries.
  for (const [cacheKey, cached] of geocodeCache) {
    if (cached.expiresAt <= Date.now()) {
      geocodeCache.delete(cacheKey);
    }
  }

  // Keep the cache size limited.
  if (
    geocodeCache.size >= MAX_CACHE_ENTRIES &&
    !geocodeCache.has(key)
  ) {
    const oldestKey = geocodeCache.keys().next().value;

    if (oldestKey) {
      geocodeCache.delete(oldestKey);
    }
  }

  geocodeCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL,
  });
}

function parseCoordinates(value) {
  const match = String(value || "").match(
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/
  );

  if (!match) return null;

  const lat = Number(match[1]);
  const lon = Number(match[2]);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }

  return { lat, lon };
}

function normalizeKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function simplifyPlaceName(value) {
  return String(value || "")
    .replace(
      /\b(agricultural produce market committee|apmc|market yard|mandi|market)\b/gi,
      " "
    )
    .replace(/[(),-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// --------------------------------------------------
// MANDI SEARCH ALTERNATIVES
// --------------------------------------------------

// Search specific market-yard names before trying
// general place names.
// These are search alternatives, not assumed coordinates.

function getMarketSearchNames(place) {
  const key = normalizeKey(place);

  if (key.includes("tanda") && key.includes("urmur")) {
    return [
      "Dana Mandi, Urmar Tanda",
      "Tanda Urmur APMC",
      "Tanda Urmar, Hoshiarpur",
    ];
  }

  if (key.includes("kotfatuhi") || key.includes("kot fatuhi")) {
    return [
      "Dana Mandi, Kot Fatuhi",
      "Kot Fatuhi APMC",
      "Kot Fatuhi, Garhshankar",
    ];
  }

  if (key.includes("mahalpur") || key.includes("mahilpur")) {
    return [
      "Dana Mandi, Mahilpur",
      "Garh Shankar Mahalpur APMC",
      "Mahilpur, Hoshiarpur",
    ];
  }

  if (key.includes("garh") && key.includes("shankar")) {
    return [
      "Dana Mandi, Garhshankar",
      "Garh Shankar APMC",
      "Garhshankar, Hoshiarpur",
    ];
  }

  if (key.includes("dasuya")) {
    return [
      "Dana Mandi, Dasuya",
      "Sabzi Mandi and Grain Market, Dasuya",
      "Dasuya APMC",
    ];
  }

  return [];
}

// --------------------------------------------------
// LOCATIONIQ API INTEGRATION
// --------------------------------------------------

async function locationIQRequest(endpoint, params) {
  const apiKey = process.env.LOCATIONIQ_API_KEY;

  if (!apiKey) {
    throw new Error(
      "LocationIQ API key is missing. Configure LOCATIONIQ_API_KEY in the server environment."
    );
  }

  let lastError;

  // Retry once for network errors and server-side failures.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await waitForLocationIQ();

      const url = new URL(
        `${LOCATIONIQ_BASE_URL}/${endpoint}`
      );

      url.searchParams.set("key", apiKey);
      url.searchParams.set("format", "json");

      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, String(value));
      }

      const response = await fetch(url.toString(), {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept-Language": "en",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(LOCATIONIQ_TIMEOUT),
      });

      const responseText = await response.text();

      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        data = null;
      }

      if (!response.ok) {
        const providerMessage =
          data?.error ||
          data?.message ||
          responseText.slice(0, 300) ||
          response.statusText;

        const error = new Error(
          `LocationIQ returned HTTP ${response.status}: ${providerMessage}`
        );

        // Do not retry authentication, validation,
        // or rate-limit errors.
        if (
          response.status < 500 ||
          response.status === 501 ||
          response.status === 503
        ) {
          throw error;
        }

        throw error;
      }

      if (!data) {
        throw new Error(
          "LocationIQ returned an invalid JSON response."
        );
      }

      if (data.error) {
        throw new Error(
          `LocationIQ error: ${data.error}`
        );
      }

      return data;
    } catch (error) {
      lastError = error;

      // Do not retry client-side errors.
      if (
        error.message?.includes("HTTP 4") ||
        error.message?.includes("API key is missing")
      ) {
        break;
      }

      if (attempt === 0) {
        await sleep(1000);
      }
    }
  }

  throw new Error(
    `Location lookup failed: ${
      lastError?.message || "Unknown error"
    }`
  );
}

// --------------------------------------------------
// FORWARD GEOCODING
// Mandi / village name -> Coordinates
// --------------------------------------------------

async function searchPlace(query) {
  const data = await locationIQRequest("search", {
    q: query,
    limit: 1,
    countrycodes: "in",
    addressdetails: 1,
  });

  if (!Array.isArray(data) || data.length === 0) {
    return null;
  }

  const lat = Number(data[0].lat);
  const lon = Number(data[0].lon);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }

  return {
    lat,
    lon,
    displayName: data[0].display_name || query,
  };
}

// --------------------------------------------------
// GEOCODE PLACE
// --------------------------------------------------

async function geocodePlace(place, district = "") {
  const cleanPlace = String(place || "").trim();
  const cleanDistrict = String(district || "").trim();

  if (!cleanPlace) return null;

  const coordinates = parseCoordinates(cleanPlace);

  if (coordinates) return coordinates;

  const cacheKey = normalizeKey(
    `forward:${cleanPlace}, ${cleanDistrict}, Punjab, India`
  );

  const cached = getCachedValue(cacheKey);

  if (cached) {
    return cached;
  }

  const specialNames = getMarketSearchNames(cleanPlace);
  const simplified = simplifyPlaceName(cleanPlace);

  const names = [
    ...specialNames,
    simplified,
    cleanPlace,
  ].filter(Boolean);

  const queries = [];

  for (const name of [...new Set(names)]) {
    queries.push(
      [name, cleanDistrict, "Punjab", "India"]
        .filter(Boolean)
        .join(", ")
    );

    queries.push(`${name}, Punjab, India`);
  }

  // If a market includes a sub-location in parentheses,
  // search that location separately.

  const bracketMatch = cleanPlace.match(/\(([^)]+)\)/);

  if (bracketMatch?.[1]) {
    queries.push(
      `${bracketMatch[1].trim()}, ${cleanDistrict}, Punjab, India`
    );
  }

  let lastNetworkError = null;

  for (const query of [...new Set(queries)]) {
    try {
      const result = await searchPlace(query);

      if (result) {
        setCachedValue(cacheKey, result);
        return result;
      }
    } catch (error) {
      lastNetworkError = error;

      // Stop further searches if the location service fails.
      break;
    }
  }

  if (lastNetworkError) {
    throw new Error(
      `Could not look up "${cleanPlace}": ${lastNetworkError.message}`
    );
  }

  // Do not cache unsuccessful searches.
  return null;
}

// --------------------------------------------------
// REVERSE GEOCODING
// GPS Coordinates -> Readable Location
// --------------------------------------------------

async function reverseGeocode(lat, lon) {
  // Round coordinates for effective cache matching.
  const cacheKey = `reverse:${lat.toFixed(5)},${lon.toFixed(5)}`;

  const cached = getCachedValue(cacheKey);

  if (cached) {
    return cached;
  }

  const data = await locationIQRequest("reverse", {
    lat,
    lon,
    zoom: 10,
    addressdetails: 1,
  });

  const address = data.address || {};

  const locality =
    address.village ||
    address.hamlet ||
    address.town ||
    address.city ||
    address.municipality ||
    address.suburb ||
    address.county ||
    "";

  const district =
    address.state_district ||
    address.district ||
    address.county ||
    "";

  const locationName = [locality, district]
    .filter(Boolean)
    .filter(
      (value, index, values) =>
        values.findIndex(
          (item) =>
            item.toLowerCase() === value.toLowerCase()
        ) === index
    )
    .join(", ");

  const location = {
    locationName: locationName || data.display_name || "",
    lat,
    lon,
  };

  setCachedValue(cacheKey, location);

  return location;
}

// --------------------------------------------------
// OSRM ROAD ROUTING
// --------------------------------------------------

async function getRoadRoute(start, destination) {
  const url =
    "https://router.project-osrm.org/route/v1/driving/" +
    `${start.lon},${start.lat};${destination.lon},${destination.lat}` +
    "?overview=false";

  let lastError;

  // Retry a transient OSRM failure once.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(OSRM_TIMEOUT),
      });

      if (!response.ok) {
        throw new Error(
          `Road-routing service returned HTTP ${response.status}.`
        );
      }

      const data = await response.json();
      const route = data.routes?.[0];

      if (
        data.code !== "Ok" ||
        !route ||
        !Number.isFinite(route.distance) ||
        !Number.isFinite(route.duration) ||
        route.distance <= 0
      ) {
        throw new Error(
          data.message || "No usable road route was found."
        );
      }

      const distanceKm = route.distance / 1000;

      return {
        distanceKm,
        durationMinutes: route.duration / 60,
        roundTripKm: distanceKm * 2,
        destinationName: destination.displayName || "",
      };
    } catch (error) {
      lastError = error;

      if (attempt === 0) {
        await sleep(700);
      }
    }
  }

  throw new Error(
    lastError?.message ||
      "Road route could not be calculated."
  );
}

// --------------------------------------------------
// MAIN API HANDLER
// --------------------------------------------------

export async function POST(request) {
  try {
    const body = await request.json();

    // ACTION 1:
    // GPS coordinates -> Readable location.

    if (body.action === "reverseGeocode") {
      const coordinates = parseCoordinates(body.origin);

      if (!coordinates) {
        return NextResponse.json(
          {
            success: false,
            error: "Valid GPS coordinates are required.",
          },
          { status: 400 }
        );
      }

      const location = await reverseGeocode(
        coordinates.lat,
        coordinates.lon
      );

      return NextResponse.json({
        success: true,
        location,
      });
    }

    // ACTION 2:
    // Calculate road routes to mandis.

    const origin = String(body.origin || "").trim();
    const district = String(body.district || "").trim();
    const markets = body.markets;

    if (!origin) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Enter your village or fetch your GPS location.",
        },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(markets) ||
      markets.length === 0 ||
      markets.length > 50
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Provide between 1 and 50 mandi names.",
        },
        { status: 400 }
      );
    }

    const start =
      parseCoordinates(origin) ||
      (await geocodePlace(origin, district));

    if (!start) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Starting location not found. Try a more specific village or GPS location.",
        },
        { status: 400 }
      );
    }

    const routes = {};
    const unavailable = [];
    const routeErrors = {};

    // Keep requests sequential to respect the geocoding service.

    for (const rawMarket of markets) {
      const market = String(rawMarket || "").trim();

      if (!market) continue;

      try {
        const destination = await geocodePlace(
          market,
          district
        );

        if (!destination) {
          unavailable.push(market);

          routeErrors[market] =
            `Could not find "${market}" or its alternate search names on the map.`;

          continue;
        }

        routes[market] = await getRoadRoute(
          start,
          destination
        );
      } catch (error) {
        unavailable.push(market);

        routeErrors[market] =
          error.message ||
          "Unable to calculate the road route.";
      }
    }

    const routeCount = Object.keys(routes).length;

    return NextResponse.json({
      success: true,
      routes,
      unavailable,
      routeErrors,
      routeCount,
      requestedCount: markets.length,
      origin: {
        lat: start.lat,
        lon: start.lon,
      },
      message:
        routeCount > 0
          ? `Road routes found for ${routeCount} of ${markets.length} mandis.`
          : "No road routes could be calculated. Check the connection or enter transport costs manually.",
    });
  } catch (error) {
    console.error("Mandi routes API error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error.message ||
          "Unable to calculate mandi routes. Please try again.",
      },
      { status: 500 }
    );
  }
}
