const pool = require('../db/pool');

// Finished rides and revenue for every start station.
// LEFT JOIN keeps stations without rides, they have 0. That is why the date
// filter is in ON: in WHERE it would remove these stations.
const STATION_REVENUE = `
  SELECT s.id AS "stationId", s.name AS "stationName",
         count(r.id)::int AS "ridesCount",
         coalesce(sum(r.cost), 0)::int AS "revenueKzt",
         coalesce(sum(r.distance_km), 0) AS "totalKm",
         coalesce(round(avg(extract(epoch FROM r.ended_at - r.started_at) / 60), 1), 0) AS "averageMinutes"
  FROM stations s
  LEFT JOIN rides r
    ON r.start_station_id = s.id
   AND r.ended_at IS NOT NULL
   AND ($1::date IS NULL OR r.started_at >= $1::date::timestamp AT TIME ZONE 'Asia/Almaty')
   AND ($2::date IS NULL OR r.started_at < ($2::date + 1)::timestamp AT TIME ZONE 'Asia/Almaty')
  GROUP BY s.id, s.name
  ORDER BY "revenueKzt" DESC, "ridesCount" DESC, s.name`;

async function stationRevenue({ from, to }) {
  const { rows } = await pool.query(STATION_REVENUE, [from, to]);
  return rows;
}

module.exports = { stationRevenue };
