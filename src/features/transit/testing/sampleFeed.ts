// A tiny made-up GTFS feed for tests: a bus line A–B–C, a cross line D–B–E, and a ferry, on a grid of stops about a
// kilometre apart near the equator.

import type { GtfsFeed } from '../build/gtfsToDay';

export const SAMPLE_FILES: Record<string, string> = {
  'agency.txt':
    'agency_id,agency_name,agency_url,agency_timezone\n1,Sample Transit,https://transit.test,America/Los_Angeles\n',
  'feed_info.txt':
    'feed_publisher_name,feed_publisher_url,feed_lang,feed_start_date,feed_end_date\nS,https://transit.test,en,20261201,20270131\n',
  'calendar.txt': [
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date',
    'WK,1,1,1,1,1,0,0,20261201,20270131',
    'SA,0,0,0,0,0,1,0,20261201,20270131',
    '',
  ].join('\n'),
  // Christmas Day runs the Saturday timetable.
  'calendar_dates.txt': 'service_id,date,exception_type\nWK,20261225,2\nSA,20261225,1\n',
  'routes.txt': [
    'route_id,agency_id,route_short_name,route_long_name,route_desc,route_type,route_color,route_text_color',
    'R1,1,1,"Alpha – Charlie",,3,FDB71A,000000',
    'R2,1,2,,"Delta, via Bravo",3,,',
    'F,1,,Water Taxi,,4,4298CC,FFFFFF',
    '',
  ].join('\r\n'),
  'stops.txt': [
    'stop_id,stop_name,stop_lat,stop_lon,location_type,parent_station',
    'A,Alpha,0.000,0.000,,',
    'B,Bravo,0.000,0.010,0,',
    'C,Charlie,0.000,0.020,,',
    'D,Delta,0.010,0.010,,',
    'E,Echo,-0.010,0.010,,',
    'ST,Station,0.000,0.010,1,',
    'F1,Pier,0.000,0.030,,',
    '',
  ].join('\n'),
  'trips.txt': [
    'route_id,service_id,trip_id,trip_headsign',
    'R1,WK,t1,Charlie',
    'R1,WK,t2,Charlie',
    'R2,WK,t3,Echo',
    'R1,SA,t4,Charlie',
    'F,WK,t5,Pier',
    'R1,WK,bad,Charlie',
    '',
  ].join('\n'),
  'stop_times.txt': [
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence',
    // Listed out of order, as feeds may.
    't1,08:10:00,08:10:00,C,3',
    't1,08:00:00,08:00:00,A,1',
    't1,,,B,2',
    't2,08:20:00,08:20:00,A,1',
    't2,08:25:00,08:26:00,B,2',
    't2,08:30:00,08:30:00,C,3',
    't3,08:03:00,08:03:00,D,1',
    't3,08:07:00,08:08:00,B,2',
    't3,08:12:00,08:12:00,E,3',
    't4,09:00:00,09:00:00,A,1',
    't4,09:05:00,09:05:00,B,2',
    't4,09:10:00,09:10:00,C,3',
    't5,25:00:00,25:00:00,C,1',
    't5,25:05:00,25:05:00,F1,2',
    'bad,08:00:00,08:00:00,A,1',
    'bad,07:50:00,07:50:00,B,2',
    '',
  ].join('\n'),
};

export const sampleFeed = (files: Record<string, string> = SAMPLE_FILES): GtfsFeed => ({
  id: 'sample',
  read: (file) => files[file] ?? null,
});
