-- The same 10 stations as in Assignment 2
INSERT INTO stations (id, name, address, capacity, available_bikes, status, opened_at, description, created_at, updated_at) VALUES
  ('a1b8a54a-6a43-4e7a-89da-dbfea1da8ed7', 'Abay Square', 'Dostyk Ave 56, Almaty', 24, 15, 'active', '2019-05-12',
   'Near the Palace of the Republic and the Kok-Tobe cable car.', '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z'),
  ('2dab5e41-85ee-4909-93f9-ff24159d7495', 'Panfilov Park', 'Gogol St 40, Almaty', 20, 8, 'active', '2018-04-20',
   'Main entrance of the park, close to Zenkov Cathedral.', '2026-12-14T09:10:00.000Z', '2026-12-14T09:10:00.000Z'),
  ('1e7da96b-d7b5-4891-ac3f-22a0997d1ae6', 'KBTU Campus', 'Tole Bi St 59, Almaty', 18, 4, 'active', '2021-09-01',
   'Student station. Responsible person: Kulan Alnur, student ID 253241.', '2026-12-14T09:20:00.000Z', '2026-12-14T09:20:00.000Z'),
  ('619a161a-5ca3-4597-a950-ad86acc78a78', 'Green Bazaar', 'Zhibek Zholy Ave 53, Almaty', 16, 0, 'active', '2019-06-03',
   'Busy station, bikes are often taken in the morning.', '2026-12-14T09:30:00.000Z', '2026-12-14T09:30:00.000Z'),
  ('7cf6d5b4-259d-4a6a-a14d-7159810dd493', 'Arbat', 'Zhibek Zholy Ave 85, Almaty', 22, 17, 'active', '2018-04-20',
   'Pedestrian street in the city centre.', '2026-12-14T09:40:00.000Z', '2026-12-14T09:40:00.000Z'),
  ('c5f1d210-783e-4167-8742-6999ae439529', 'First President Park', 'Navoi St 1, Almaty', 30, 21, 'active', '2020-07-15',
   'Popular start point for long rides.', '2026-12-14T09:50:00.000Z', '2026-12-14T09:50:00.000Z'),
  ('178fa0e4-6c61-4e62-b384-fe947e1a647c', 'Almaty-2 Railway Station', 'Abylai Khan Ave 1, Almaty', 28, 12, 'active', '2019-08-10',
   'In front of the main building of the railway station.', '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z'),
  ('1b805a2d-28c6-4cbe-8754-fe98fc3205ae', 'Central Stadium', 'Abay Ave 48, Almaty', 26, 5, 'maintenance', '2018-05-01',
   'Six docks are under repair.', '2026-12-14T10:10:00.000Z', '2026-12-14T10:10:00.000Z'),
  ('4e9c0996-0612-4bf1-918f-c3c27a321e77', 'Botanical Garden', 'Timiryazev St 36, Almaty', 14, 9, 'active', '2022-04-18',
   'Station at the north gate.', '2026-12-14T10:20:00.000Z', '2026-12-14T10:20:00.000Z'),
  ('220d42c1-8cb4-4894-9674-f68adb9cb035', 'Sairan Lake', 'Tole Bi St 285, Almaty', 12, 0, 'closed', '2017-06-25',
   'Closed because of road works.', '2026-12-14T10:30:00.000Z', '2026-12-14T10:30:00.000Z');

-- One row for every available bike, so available_bikes is equal to the real
-- number of bikes at the station. Codes: KB-001 ... KB-091
INSERT INTO bikes (code, model, station_id)
SELECT 'KB-' || lpad((row_number() OVER (ORDER BY s.created_at, n))::text, 3, '0'),
       (ARRAY['City Classic', 'City Light', 'E-Bike'])[n % 3 + 1],
       s.id
FROM stations s
CROSS JOIN generate_series(1, s.available_bikes) AS n;

-- Bikes that are not at a station now
INSERT INTO bikes (code, model, status) VALUES
  ('KB-092', 'City Classic', 'in_use'),
  ('KB-093', 'E-Bike', 'in_use'),
  ('KB-094', 'City Light', 'maintenance'),
  ('KB-095', 'E-Bike', 'maintenance');

-- Finished rides. The cost follows the tariffs in lib/calculator.js
INSERT INTO rides (bike_id, start_station_id, end_station_id, rider_name, plan, started_at, ended_at, distance_km, cost)
SELECT b.id, s1.id, s2.id, v.rider, v.plan,
       v.started_at::timestamptz, v.started_at::timestamptz + v.minutes * interval '1 minute', v.km, v.cost
FROM (VALUES
  ('KB-003', 'Kulan Alnur', 'subscription', 'KBTU Campus', 'Abay Square', '2026-11-03 08:40+05', 18, 3.1, 0),
  ('KB-017', 'Aigerim Sadykova', 'pay-as-you-go', 'Abay Square', 'Panfilov Park', '2026-11-05 12:15+05', 22, 3.8, 860),
  ('KB-030', 'Dias Omarov', 'day-pass', 'Panfilov Park', 'Arbat', '2026-11-08 15:00+05', 75, 9.4, 300),
  ('KB-024', 'Kulan Alnur', 'subscription', 'Arbat', 'KBTU Campus', '2026-11-12 09:05+05', 12, 1.9, 0),
  ('KB-050', 'Madina Akhmetova', 'pay-as-you-go', 'Abay Square', 'First President Park', '2026-11-15 11:30+05', 48, 8.2, 1640),
  ('KB-070', 'Timur Bekov', 'day-pass', 'First President Park', 'Almaty-2 Railway Station', '2026-11-21 10:10+05', 94, 14.6, 680),
  ('KB-041', 'Alina Kim', 'pay-as-you-go', 'Almaty-2 Railway Station', 'Arbat', '2026-11-28 18:20+05', 16, 2.7, 680),
  ('KB-025', 'Kulan Alnur', 'subscription', 'Abay Square', 'KBTU Campus', '2026-12-02 08:35+05', 20, 3.2, 0),
  ('KB-085', 'Dias Omarov', 'subscription', 'KBTU Campus', 'Botanical Garden', '2026-12-04 17:45+05', 62, 7.5, 255),
  ('KB-008', 'Aigerim Sadykova', 'pay-as-you-go', 'Arbat', 'Abay Square', '2026-12-09 13:00+05', 9, 1.4, 470),
  ('KB-055', 'Timur Bekov', 'pay-as-you-go', 'First President Park', 'First President Park', '2026-12-12 14:25+05', 35, 6, 1250),
  ('KB-020', 'Madina Akhmetova', 'day-pass', 'Almaty-2 Railway Station', 'Panfilov Park', '2026-12-19 16:05+05', 40, 5.3, 0)
) AS v (code, rider, plan, start_name, end_name, started_at, minutes, km, cost)
JOIN bikes b ON b.code = v.code
JOIN stations s1 ON s1.name = v.start_name
JOIN stations s2 ON s2.name = v.end_name;

-- Two rides that are active now
INSERT INTO rides (bike_id, start_station_id, rider_name, plan, started_at)
SELECT b.id, s.id, v.rider, v.plan, now() - v.minutes * interval '1 minute'
FROM (VALUES
  ('KB-092', 'Alina Kim', 'pay-as-you-go', 'Green Bazaar', 25),
  ('KB-093', 'Kulan Alnur', 'subscription', 'KBTU Campus', 10)
) AS v (code, rider, plan, start_name, minutes)
JOIN bikes b ON b.code = v.code
JOIN stations s ON s.name = v.start_name;
