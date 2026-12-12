import fs from 'node:fs';
import path from 'node:path';

const CITIES = [
  {
    id: 'ph-bgc',
    name: 'Bonifacio Global City',
    city: 'Taguig, Metro Manila',
    country: 'Philippines',
    countryCode: 'PH',
    drivingSide: 'right',
    bbox: [121.0472, 14.5498, 121.0522, 14.5536],
    description: 'High-density Philippine business district with intense motorcycle & van traffic.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.42, motorcycle: 0.34, van: 0.16, truck: 0.08 },
      aggressiveness: 0.58,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'ph-makati',
    name: 'Makati CBD (Salcedo)',
    city: 'Makati, Metro Manila',
    country: 'Philippines',
    countryCode: 'PH',
    drivingSide: 'right',
    bbox: [121.0205, 14.5570, 121.0258, 14.5612],
    description: 'Tight financial district blocks packed with commuters, vans, and delivery riders.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.44, motorcycle: 0.32, van: 0.18, truck: 0.06 },
      aggressiveness: 0.62,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'ph-cebu',
    name: 'Cebu IT Park',
    city: 'Cebu City',
    country: 'Philippines',
    countryCode: 'PH',
    drivingSide: 'right',
    bbox: [123.9035, 10.3280, 123.9090, 10.3322],
    description: 'Modern Visayas tech hub with steady motorcycle surges and corporate shuttles.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.38, motorcycle: 0.40, van: 0.16, truck: 0.06 },
      aggressiveness: 0.55,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'in-indiranagar',
    name: 'Indiranagar 100ft Rd',
    city: 'Bengaluru',
    country: 'India',
    countryCode: 'IN',
    drivingSide: 'left',
    bbox: [77.6380, 12.9690, 77.6435, 12.9735],
    description: 'Left-hand traffic grid with heavy two-wheeler weaving and bustling cross streets.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.34, motorcycle: 0.46, van: 0.13, truck: 0.07 },
      aggressiveness: 0.68,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'in-mumbai',
    name: 'Bandra West',
    city: 'Mumbai',
    country: 'India',
    countryCode: 'IN',
    drivingSide: 'left',
    bbox: [72.8315, 19.0585, 72.8370, 19.0628],
    description: 'Dense coastal Mumbai commercial blocks with intense left-hand rush-hour volume.',
    trafficProfile: {
      spawnRatePerMin: 40,
      mix: { car: 0.36, motorcycle: 0.44, van: 0.14, truck: 0.06 },
      aggressiveness: 0.70,
      baseSpeedKmh: 32,
    },
  },
  {
    id: 'in-delhi',
    name: 'Karol Bagh',
    city: 'New Delhi',
    country: 'India',
    countryCode: 'IN',
    drivingSide: 'left',
    bbox: [77.1875, 28.6470, 77.1930, 28.6512],
    description: 'Tight market grid in central Delhi with high motorcycle and delivery density.',
    trafficProfile: {
      spawnRatePerMin: 39,
      mix: { car: 0.32, motorcycle: 0.48, van: 0.13, truck: 0.07 },
      aggressiveness: 0.72,
      baseSpeedKmh: 32,
    },
  },
  {
    id: 'us-manhattan',
    name: 'Midtown Manhattan',
    city: 'New York City',
    country: 'USA',
    countryCode: 'US',
    drivingSide: 'right',
    bbox: [-73.9835, 40.7562, -73.9775, 40.7602],
    description: 'Classic 3–5 block avenue grid with high car volume and delivery trucks.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.56, motorcycle: 0.06, van: 0.22, truck: 0.16 },
      aggressiveness: 0.48,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'us-chicago',
    name: 'The Loop',
    city: 'Chicago',
    country: 'USA',
    countryCode: 'US',
    drivingSide: 'right',
    bbox: [-87.6325, 41.8795, -87.6260, 41.8835],
    description: 'Symmetric downtown Chicago grid with heavy commuter cars and box trucks.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.54, motorcycle: 0.06, van: 0.22, truck: 0.18 },
      aggressiveness: 0.45,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'us-sf',
    name: 'Financial District',
    city: 'San Francisco',
    country: 'USA',
    countryCode: 'US',
    drivingSide: 'right',
    bbox: [-122.4045, 37.7860, -122.3980, 37.7902],
    description: 'Busy San Francisco downtown blocks intersecting Market Street corridors.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.55, motorcycle: 0.11, van: 0.22, truck: 0.12 },
      aggressiveness: 0.44,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'cn-shanghai',
    name: 'Jing\'an District',
    city: 'Shanghai',
    country: 'China',
    countryCode: 'CN',
    drivingSide: 'right',
    bbox: [121.4455, 31.2240, 121.4515, 31.2285],
    description: 'Wide urban arterials with heavy mixed car and scooter throughput.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.48, motorcycle: 0.28, van: 0.15, truck: 0.09 },
      aggressiveness: 0.50,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'cn-beijing',
    name: 'Sanlitun / Chaoyang',
    city: 'Beijing',
    country: 'China',
    countryCode: 'CN',
    drivingSide: 'right',
    bbox: [116.4500, 39.9315, 116.4565, 39.9360],
    description: 'High-volume Beijing commercial district with broad avenues and steady scooters.',
    trafficProfile: {
      spawnRatePerMin: 37,
      mix: { car: 0.52, motorcycle: 0.24, van: 0.15, truck: 0.09 },
      aggressiveness: 0.52,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'cn-shenzhen',
    name: 'Futian CBD',
    city: 'Shenzhen',
    country: 'China',
    countryCode: 'CN',
    drivingSide: 'right',
    bbox: [114.0525, 22.5365, 114.0590, 22.5410],
    description: 'Modern tech metropolis grid with fast multi-lane flow and dense commuter surges.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.50, motorcycle: 0.26, van: 0.15, truck: 0.09 },
      aggressiveness: 0.48,
      baseSpeedKmh: 44,
    },
  },
  {
    id: 'ru-moscow',
    name: 'Patriarch\'s District',
    city: 'Moscow',
    country: 'Russia',
    countryCode: 'RU',
    drivingSide: 'right',
    bbox: [37.5895, 55.7615, 37.5965, 55.7655],
    description: 'Historic central blocks intersecting busy Moscow avenues with heavy vehicles.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.58, motorcycle: 0.08, van: 0.18, truck: 0.16 },
      aggressiveness: 0.52,
      baseSpeedKmh: 44,
    },
  },
  {
    id: 'ru-spb',
    name: 'Nevsky / Liteyny',
    city: 'Saint Petersburg',
    country: 'Russia',
    countryCode: 'RU',
    drivingSide: 'right',
    bbox: [30.3430, 59.9325, 30.3515, 59.9370],
    description: 'Imperial Saint Petersburg grid with wide prospekts and commercial deliveries.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.56, motorcycle: 0.07, van: 0.20, truck: 0.17 },
      aggressiveness: 0.50,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'ru-kazan',
    name: 'Vakhitovsky Center',
    city: 'Kazan',
    country: 'Russia',
    countryCode: 'RU',
    drivingSide: 'right',
    bbox: [49.1125, 55.7865, 49.1205, 55.7910],
    description: 'Central Kazan street grid balancing commuter cars and heavy freight trucks.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.55, motorcycle: 0.09, van: 0.19, truck: 0.17 },
      aggressiveness: 0.48,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'uk-soho',
    name: 'Soho & Broadwick',
    city: 'London',
    country: 'UK',
    countryCode: 'GB',
    drivingSide: 'left',
    bbox: [-0.1375, 51.5118, -0.1310, 51.5155],
    description: 'Left-hand traffic historic London grid with tight turns and commercial vans.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.46, motorcycle: 0.14, van: 0.28, truck: 0.12 },
      aggressiveness: 0.36,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'uk-manchester',
    name: 'Northern Quarter',
    city: 'Manchester',
    country: 'UK',
    countryCode: 'GB',
    drivingSide: 'left',
    bbox: [-2.2385, 53.4815, -2.2315, 53.4855],
    description: 'Classic red-brick Manchester grid with left-hand one-ways and steady van traffic.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.48, motorcycle: 0.12, van: 0.27, truck: 0.13 },
      aggressiveness: 0.38,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'uk-edinburgh',
    name: 'New Town (George St)',
    city: 'Edinburgh',
    country: 'UK',
    countryCode: 'GB',
    drivingSide: 'left',
    bbox: [-3.2045, 55.9510, -3.1965, 55.9550],
    description: 'Orderly Georgian grid in central Edinburgh with left-hand traffic and buses/vans.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.50, motorcycle: 0.10, van: 0.28, truck: 0.12 },
      aggressiveness: 0.34,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'sg-cbd',
    name: 'Tanjong Pagar / CBD',
    city: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    drivingSide: 'left',
    bbox: [103.8465, 1.2775, 103.8520, 1.2818],
    description: 'Orderly left-hand traffic financial district with disciplined multi-lane flow.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.54, motorcycle: 0.18, van: 0.18, truck: 0.10 },
      aggressiveness: 0.32,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'sg-bugis',
    name: 'Bugis / Kampong Glam',
    city: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    drivingSide: 'left',
    bbox: [103.8545, 1.2985, 103.8602, 1.3028],
    description: 'Crisp heritage street grid with brisk left-hand traffic and commercial vans.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.50, motorcycle: 0.20, van: 0.20, truck: 0.10 },
      aggressiveness: 0.34,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'sg-orchard',
    name: 'Orchard / Somerset',
    city: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    drivingSide: 'left',
    bbox: [103.8355, 1.3005, 103.8415, 1.3048],
    description: 'High-volume shopping boulevard intersecting tight central Singapore blocks.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.56, motorcycle: 0.16, van: 0.18, truck: 0.10 },
      aggressiveness: 0.35,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'jm-kingston',
    name: 'Downtown (King St)',
    city: 'Kingston',
    country: 'Jamaica',
    countryCode: 'JM',
    drivingSide: 'left',
    bbox: [-76.7955, 17.9655, -76.7895, 17.9700],
    description: 'Classic left-hand traffic downtown Kingston grid with lively commuter vans and cars.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.48, motorcycle: 0.20, van: 0.22, truck: 0.10 },
      aggressiveness: 0.56,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'jm-newkingston',
    name: 'New Kingston (Knutsford)',
    city: 'Kingston',
    country: 'Jamaica',
    countryCode: 'JM',
    drivingSide: 'left',
    bbox: [-76.7915, 18.0040, -76.7855, 18.0085],
    description: 'Modern Kingston commercial blocks with busy rush-hour office traffic.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.52, motorcycle: 0.16, van: 0.22, truck: 0.10 },
      aggressiveness: 0.54,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'jm-mobay',
    name: 'Sam Sharpe Square',
    city: 'Montego Bay',
    country: 'Jamaica',
    countryCode: 'JM',
    drivingSide: 'left',
    bbox: [-77.9255, 18.4690, -77.9195, 18.4735],
    description: 'Vibrant Montego Bay center with tight left-hand junctions and heavy van traffic.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.44, motorcycle: 0.22, van: 0.24, truck: 0.10 },
      aggressiveness: 0.58,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'jp-ginza',
    name: 'Ginza (Chuo-dori)',
    city: 'Tokyo',
    country: 'Japan',
    countryCode: 'JP',
    drivingSide: 'left',
    bbox: [139.7615, 35.6695, 139.7675, 35.6738],
    description: 'Precision left-hand traffic grid in central Tokyo with disciplined taxis and vans.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.54, motorcycle: 0.14, van: 0.22, truck: 0.10 },
      aggressiveness: 0.26,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'jp-osaka',
    name: 'Shinsaibashi / Namba',
    city: 'Osaka',
    country: 'Japan',
    countryCode: 'JP',
    drivingSide: 'left',
    bbox: [135.4985, 34.6700, 135.5045, 34.6745],
    description: 'Orthogonal Osaka commercial grid with lively left-hand commuter and delivery flow.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.50, motorcycle: 0.18, van: 0.22, truck: 0.10 },
      aggressiveness: 0.30,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'jp-kyoto',
    name: 'Shijo-Karasuma',
    city: 'Kyoto',
    country: 'Japan',
    countryCode: 'JP',
    drivingSide: 'left',
    bbox: [135.7565, 35.0015, 135.7628, 35.0060],
    description: 'Classic historic Kyoto grid with orderly left-hand traffic and narrow side streets.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.52, motorcycle: 0.16, van: 0.22, truck: 0.10 },
      aggressiveness: 0.25,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'kr-gangnam',
    name: 'Gangnam / Teheran-ro',
    city: 'Seoul',
    country: 'South Korea',
    countryCode: 'KR',
    drivingSide: 'right',
    bbox: [127.0265, 37.4970, 127.0330, 37.5015],
    description: 'High-volume Seoul business district with brisk right-hand traffic and delivery bikes.',
    trafficProfile: {
      spawnRatePerMin: 40,
      mix: { car: 0.54, motorcycle: 0.20, van: 0.16, truck: 0.10 },
      aggressiveness: 0.52,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'kr-myeongdong',
    name: 'Euljiro / Myeongdong',
    city: 'Seoul',
    country: 'South Korea',
    countryCode: 'KR',
    drivingSide: 'right',
    bbox: [126.9825, 37.5635, 126.9890, 37.5680],
    description: 'Dense central Seoul shopping and office blocks with heavy commercial vans.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.50, motorcycle: 0.22, van: 0.18, truck: 0.10 },
      aggressiveness: 0.50,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'kr-busan',
    name: 'Seomyeon Center',
    city: 'Busan',
    country: 'South Korea',
    countryCode: 'KR',
    drivingSide: 'right',
    bbox: [129.0565, 35.1545, 129.0630, 35.1590],
    description: 'Bustling Busan hub intersecting wide right-hand arterials and tight side blocks.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.52, motorcycle: 0.18, van: 0.18, truck: 0.12 },
      aggressiveness: 0.54,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'id-jakarta',
    name: 'SCBD / Sudirman',
    city: 'Jakarta',
    country: 'Indonesia',
    countryCode: 'ID',
    drivingSide: 'left',
    bbox: [106.8070, -6.2280, 106.8130, -6.2235],
    description: 'High-density left-hand Jakarta financial district with heavy motorcycle waves.',
    trafficProfile: {
      spawnRatePerMin: 40,
      mix: { car: 0.36, motorcycle: 0.44, van: 0.14, truck: 0.06 },
      aggressiveness: 0.64,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'id-bandung',
    name: 'Braga / Asia Afrika',
    city: 'Bandung',
    country: 'Indonesia',
    countryCode: 'ID',
    drivingSide: 'left',
    bbox: [107.6065, -6.9225, 107.6125, -6.9175],
    description: 'Historic central Bandung blocks with bustling left-hand two-wheeler traffic.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.34, motorcycle: 0.46, van: 0.14, truck: 0.06 },
      aggressiveness: 0.60,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'id-surabaya',
    name: 'Tunjungan Center',
    city: 'Surabaya',
    country: 'Indonesia',
    countryCode: 'ID',
    drivingSide: 'left',
    bbox: [112.7355, -7.2635, 112.7418, -7.2585],
    description: 'Busy East Java commercial grid with dense scooters, cars, and delivery vans.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.36, motorcycle: 0.42, van: 0.14, truck: 0.08 },
      aggressiveness: 0.62,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'mx-cdmx',
    name: 'Roma Norte',
    city: 'Mexico City',
    country: 'Mexico',
    countryCode: 'MX',
    drivingSide: 'right',
    bbox: [-99.1645, 19.4175, -99.1580, 19.4222],
    description: 'Vibrant Mexico City right-hand grid with intense commuter cars and delivery vans.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.50, motorcycle: 0.20, van: 0.20, truck: 0.10 },
      aggressiveness: 0.58,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'mx-gdl',
    name: 'Centro Historico',
    city: 'Guadalajara',
    country: 'Mexico',
    countryCode: 'MX',
    drivingSide: 'right',
    bbox: [-103.3530, 20.6745, -103.3465, 20.6790],
    description: 'Orthogonal Guadalajara downtown blocks with lively right-hand commercial flow.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.50, motorcycle: 0.18, van: 0.20, truck: 0.12 },
      aggressiveness: 0.54,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'mx-mty',
    name: 'Centro / Barrio Antiguo',
    city: 'Monterrey',
    country: 'Mexico',
    countryCode: 'MX',
    drivingSide: 'right',
    bbox: [-100.3145, 25.6675, -100.3080, 25.6720],
    description: 'Crisp central Monterrey grid balancing commuter cars and industrial freight.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.52, motorcycle: 0.14, van: 0.20, truck: 0.14 },
      aggressiveness: 0.55,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'fr-paris',
    name: 'Opéra / Saint-Honoré',
    city: 'Paris',
    country: 'France',
    countryCode: 'FR',
    drivingSide: 'right',
    bbox: [2.3315, 48.8675, 2.3385, 48.8718],
    description: 'Haussmannian central Paris avenues intersecting dense right-hand city blocks.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.48, motorcycle: 0.22, van: 0.20, truck: 0.10 },
      aggressiveness: 0.50,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'fr-lyon',
    name: 'Presqu\'île / Bellecour',
    city: 'Lyon',
    country: 'France',
    countryCode: 'FR',
    drivingSide: 'right',
    bbox: [4.8310, 45.7595, 4.8380, 45.7640],
    description: 'Classic orthogonal Lyon peninsula grid with steady commuter cars and scooters.',
    trafficProfile: {
      spawnRatePerMin: 33,
      mix: { car: 0.50, motorcycle: 0.18, van: 0.22, truck: 0.10 },
      aggressiveness: 0.46,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'fr-marseille',
    name: 'Vieux-Port / Castellane',
    city: 'Marseille',
    country: 'France',
    countryCode: 'FR',
    drivingSide: 'right',
    bbox: [5.3765, 43.2895, 5.3835, 43.2938],
    description: 'Lively Mediterranean port blocks with energetic scooters and commercial vans.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.46, motorcycle: 0.24, van: 0.20, truck: 0.10 },
      aggressiveness: 0.56,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'de-berlin',
    name: 'Mitte / Friedrichstraße',
    city: 'Berlin',
    country: 'Germany',
    countryCode: 'DE',
    drivingSide: 'right',
    bbox: [13.3855, 52.5110, 13.3935, 52.5152],
    description: 'Orderly central Berlin grid with disciplined right-hand flow and delivery trucks.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.56, motorcycle: 0.10, van: 0.20, truck: 0.14 },
      aggressiveness: 0.34,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'de-munich',
    name: 'Maxvorstadt',
    city: 'Munich',
    country: 'Germany',
    countryCode: 'DE',
    drivingSide: 'right',
    bbox: [11.5645, 48.1465, 11.5725, 48.1508],
    description: 'Symmetric Munich cultural district grid with brisk, disciplined urban traffic.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.58, motorcycle: 0.10, van: 0.20, truck: 0.12 },
      aggressiveness: 0.32,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'de-hamburg',
    name: 'Neustadt / Altstadt',
    city: 'Hamburg',
    country: 'Germany',
    countryCode: 'DE',
    drivingSide: 'right',
    bbox: [9.9885, 53.5495, 9.9965, 53.5538],
    description: 'Busy northern port city center balancing commuters and commercial freight vans.',
    trafficProfile: {
      spawnRatePerMin: 33,
      mix: { car: 0.54, motorcycle: 0.08, van: 0.22, truck: 0.16 },
      aggressiveness: 0.34,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'za-capetown',
    name: 'City Bowl (Long St)',
    city: 'Cape Town',
    country: 'South Africa',
    countryCode: 'ZA',
    drivingSide: 'left',
    bbox: [18.4165, -33.9245, 18.4230, -33.9200],
    description: 'Crisp left-hand traffic Cape Town CBD grid with commuter cars and minibus vans.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.50, motorcycle: 0.12, van: 0.28, truck: 0.10 },
      aggressiveness: 0.52,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'za-joburg',
    name: 'Sandton CBD',
    city: 'Johannesburg',
    country: 'South Africa',
    countryCode: 'ZA',
    drivingSide: 'left',
    bbox: [28.0510, -26.1095, 28.0578, -26.1050],
    description: 'High-volume Johannesburg financial center with intense left-hand rush-hour surges.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.54, motorcycle: 0.10, van: 0.26, truck: 0.10 },
      aggressiveness: 0.56,
      baseSpeedKmh: 42,
    },
  },
  {
    id: 'za-durban',
    name: 'Durban Central',
    city: 'Durban',
    country: 'South Africa',
    countryCode: 'ZA',
    drivingSide: 'left',
    bbox: [31.0215, -29.8605, 31.0285, -29.8560],
    description: 'Busy coastal KwaZulu-Natal city grid with heavy van and port-freight flow.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.46, motorcycle: 0.12, van: 0.28, truck: 0.14 },
      aggressiveness: 0.54,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'au-sydney',
    name: 'Sydney CBD (George St)',
    city: 'Sydney',
    country: 'Australia',
    countryCode: 'AU',
    drivingSide: 'left',
    bbox: [151.2055, -33.8725, 151.2115, -33.8680],
    description: 'Bustling left-hand traffic Sydney financial district with steady commercial vans.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.54, motorcycle: 0.12, van: 0.22, truck: 0.12 },
      aggressiveness: 0.38,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'au-melbourne',
    name: 'Hoddle Grid (Collins St)',
    city: 'Melbourne',
    country: 'Australia',
    countryCode: 'AU',
    drivingSide: 'left',
    bbox: [144.9605, -37.8170, 144.9670, -37.8125],
    description: 'Iconic orthogonal Melbourne CBD blocks with orderly left-hand urban traffic.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.54, motorcycle: 0.12, van: 0.22, truck: 0.12 },
      aggressiveness: 0.36,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'au-brisbane',
    name: 'Brisbane CBD (Queen St)',
    city: 'Brisbane',
    country: 'Australia',
    countryCode: 'AU',
    drivingSide: 'left',
    bbox: [153.0235, -27.4720, 153.0298, -27.4675],
    description: 'Crisp riverfront Brisbane CBD grid balancing commuters and delivery vehicles.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.56, motorcycle: 0.12, van: 0.20, truck: 0.12 },
      aggressiveness: 0.36,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'zw-harare',
    name: 'Harare CBD (Samora Machel)',
    city: 'Harare',
    country: 'Zimbabwe',
    countryCode: 'ZW',
    drivingSide: 'left',
    bbox: [31.0445, -17.8325, 31.0510, -17.8280],
    description: 'Crisp orthogonal left-hand Harare CBD grid with lively commuter vans and cars.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.46, motorcycle: 0.14, van: 0.30, truck: 0.10 },
      aggressiveness: 0.54,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'zw-bulawayo',
    name: 'Bulawayo CBD (Fife St)',
    city: 'Bulawayo',
    country: 'Zimbabwe',
    countryCode: 'ZW',
    drivingSide: 'left',
    bbox: [28.5815, -20.1565, 28.5880, -20.1518],
    description: 'Famous wide orthogonal Bulawayo avenues with steady left-hand commercial flow.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.48, motorcycle: 0.12, van: 0.28, truck: 0.12 },
      aggressiveness: 0.48,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'zw-mutare',
    name: 'Mutare CBD (Chitepo St)',
    city: 'Mutare',
    country: 'Zimbabwe',
    countryCode: 'ZW',
    drivingSide: 'left',
    bbox: [32.6685, -18.9755, 32.6750, -18.9708],
    description: 'Clean eastern highlands city grid balancing commuter vans and freight trucks.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.46, motorcycle: 0.14, van: 0.26, truck: 0.14 },
      aggressiveness: 0.48,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'cl-santiago',
    name: 'Santiago Centro',
    city: 'Santiago',
    country: 'Chile',
    countryCode: 'CL',
    drivingSide: 'right',
    bbox: [-70.6545, -33.4435, -70.6480, -33.4388],
    description: 'Crisp central Santiago grid intersecting Alameda with steady commuter and van traffic.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.52, motorcycle: 0.16, van: 0.20, truck: 0.12 },
      aggressiveness: 0.48,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'cl-valparaiso',
    name: 'El Almendral',
    city: 'Valparaíso',
    country: 'Chile',
    countryCode: 'CL',
    drivingSide: 'right',
    bbox: [-71.6225, -33.0485, -71.6155, -33.0440],
    description: 'Coastal Valparaíso downtown blocks balancing commuter cars and port deliveries.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.48, motorcycle: 0.16, van: 0.22, truck: 0.14 },
      aggressiveness: 0.50,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'cl-concepcion',
    name: 'Plaza Independencia',
    city: 'Concepción',
    country: 'Chile',
    countryCode: 'CL',
    drivingSide: 'right',
    bbox: [-73.0535, -36.8295, -73.0468, -36.8250],
    description: 'Orthogonal southern Chilean downtown grid with balanced commercial traffic.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.52, motorcycle: 0.14, van: 0.22, truck: 0.12 },
      aggressiveness: 0.46,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'br-saopaulo',
    name: 'Avenida Paulista',
    city: 'São Paulo',
    country: 'Brazil',
    countryCode: 'BR',
    drivingSide: 'right',
    bbox: [-46.6590, -23.5640, -46.6525, -23.5592],
    description: 'High-volume São Paulo financial corridor with heavy cars and weaving motoboys.',
    trafficProfile: {
      spawnRatePerMin: 40,
      mix: { car: 0.48, motorcycle: 0.28, van: 0.15, truck: 0.09 },
      aggressiveness: 0.60,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'br-rio',
    name: 'Copacabana',
    city: 'Rio de Janeiro',
    country: 'Brazil',
    countryCode: 'BR',
    drivingSide: 'right',
    bbox: [-43.1895, -22.9710, -43.1830, -22.9665],
    description: 'Iconic beachfront Rio grid with energetic right-hand commuter and scooter flow.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.48, motorcycle: 0.24, van: 0.18, truck: 0.10 },
      aggressiveness: 0.58,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'br-bh',
    name: 'Savassi / Funcionários',
    city: 'Belo Horizonte',
    country: 'Brazil',
    countryCode: 'BR',
    drivingSide: 'right',
    bbox: [-43.9385, -19.9405, -43.9320, -19.9358],
    description: 'Planned orthogonal Belo Horizonte blocks with lively mixed urban traffic.',
    trafficProfile: {
      spawnRatePerMin: 35,
      mix: { car: 0.50, motorcycle: 0.22, van: 0.18, truck: 0.10 },
      aggressiveness: 0.54,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'co-bogota',
    name: 'Chapinero / Zona T',
    city: 'Bogotá',
    country: 'Colombia',
    countryCode: 'CO',
    drivingSide: 'right',
    bbox: [-74.0575, 4.6645, -74.0510, 4.6695],
    description: 'High-altitude Bogotá commercial grid with intense motorcycles and commuter cars.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.44, motorcycle: 0.30, van: 0.16, truck: 0.10 },
      aggressiveness: 0.58,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'co-medellin',
    name: 'Laureles / Estadio',
    city: 'Medellín',
    country: 'Colombia',
    countryCode: 'CO',
    drivingSide: 'right',
    bbox: [-75.5955, 6.2425, -75.5890, 6.2475],
    description: 'Lively Medellín street grid with energetic scooters, cars, and delivery vans.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.42, motorcycle: 0.34, van: 0.16, truck: 0.08 },
      aggressiveness: 0.56,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'co-cartagena',
    name: 'Centro Histórico',
    city: 'Cartagena',
    country: 'Colombia',
    countryCode: 'CO',
    drivingSide: 'right',
    bbox: [-75.5535, 10.4215, -75.5470, 10.4265],
    description: 'Tight historic Caribbean walled-city blocks with nimble scooters and taxis.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.44, motorcycle: 0.32, van: 0.16, truck: 0.08 },
      aggressiveness: 0.55,
      baseSpeedKmh: 32,
    },
  },
  {
    id: 'td-ndjamena',
    name: 'Avenue Charles de Gaulle',
    city: 'N\'Djamena',
    country: 'Chad',
    countryCode: 'TD',
    drivingSide: 'right',
    bbox: [15.0425, 12.1045, 15.0505, 12.1105],
    description: 'Central N\'Djamena avenues intersecting bustling right-hand commercial blocks.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.38, motorcycle: 0.38, van: 0.16, truck: 0.08 },
      aggressiveness: 0.58,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'td-moundou',
    name: 'Moundou Centre',
    city: 'Moundou',
    country: 'Chad',
    countryCode: 'TD',
    drivingSide: 'right',
    bbox: [16.0775, 8.5625, 16.0855, 8.5685],
    description: 'Southern Chad economic hub with steady two-wheeler and freight truck traffic.',
    trafficProfile: {
      spawnRatePerMin: 28,
      mix: { car: 0.34, motorcycle: 0.42, van: 0.14, truck: 0.10 },
      aggressiveness: 0.54,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'td-sarh',
    name: 'Sarh Centre',
    city: 'Sarh',
    country: 'Chad',
    countryCode: 'TD',
    drivingSide: 'right',
    bbox: [18.3855, 9.1395, 18.3935, 9.1455],
    description: 'Orderly tree-lined Sarh grid balancing motorcycles, cars, and regional transport.',
    trafficProfile: {
      spawnRatePerMin: 26,
      mix: { car: 0.34, motorcycle: 0.44, van: 0.14, truck: 0.08 },
      aggressiveness: 0.52,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'ml-bamako',
    name: 'Commune III / Centre',
    city: 'Bamako',
    country: 'Mali',
    countryCode: 'ML',
    drivingSide: 'right',
    bbox: [-8.0045, 12.6365, -7.9975, 12.6420],
    description: 'Vibrant Bamako downtown grid packed with commuter motorcycles and minibuses.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.34, motorcycle: 0.44, van: 0.15, truck: 0.07 },
      aggressiveness: 0.62,
      baseSpeedKmh: 34,
    },
  },
  {
    id: 'ml-sikasso',
    name: 'Sikasso Centre',
    city: 'Sikasso',
    country: 'Mali',
    countryCode: 'ML',
    drivingSide: 'right',
    bbox: [-5.6715, 11.3145, -5.6635, 11.3205],
    description: 'Southern Mali crossroads grid with lively two-wheelers and trade trucks.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.32, motorcycle: 0.46, van: 0.14, truck: 0.08 },
      aggressiveness: 0.56,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'ml-segou',
    name: 'Ségou Centre',
    city: 'Ségou',
    country: 'Mali',
    countryCode: 'ML',
    drivingSide: 'right',
    bbox: [-6.2695, 13.4375, -6.2615, 13.4435],
    description: 'Niger River city center grid with steady scooters, cars, and commercial vans.',
    trafficProfile: {
      spawnRatePerMin: 28,
      mix: { car: 0.34, motorcycle: 0.44, van: 0.14, truck: 0.08 },
      aggressiveness: 0.54,
      baseSpeedKmh: 36,
    },
  },
  {
    id: 'nz-auckland',
    name: 'Queen St / CBD',
    city: 'Auckland',
    country: 'New Zealand',
    countryCode: 'NZ',
    drivingSide: 'left',
    bbox: [174.7615, -36.8515, 174.7685, -36.8465],
    description: 'Left-hand traffic Auckland downtown blocks with brisk commuter and van flow.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.54, motorcycle: 0.10, van: 0.24, truck: 0.12 },
      aggressiveness: 0.36,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'nz-wellington',
    name: 'Te Aro / Courtenay',
    city: 'Wellington',
    country: 'New Zealand',
    countryCode: 'NZ',
    drivingSide: 'left',
    bbox: [174.7735, -41.2925, 174.7805, -41.2875],
    description: 'Compact harbourside Wellington grid with disciplined left-hand urban traffic.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.52, motorcycle: 0.12, van: 0.24, truck: 0.12 },
      aggressiveness: 0.34,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'nz-christchurch',
    name: 'Cathedral Square / CBD',
    city: 'Christchurch',
    country: 'New Zealand',
    countryCode: 'NZ',
    drivingSide: 'left',
    bbox: [172.6325, -43.5345, 172.6395, -43.5295],
    description: 'Clean orthogonal South Island CBD grid with smooth left-hand commuter flow.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.56, motorcycle: 0.10, van: 0.22, truck: 0.12 },
      aggressiveness: 0.32,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'es-madrid',
    name: 'Salamanca',
    city: 'Madrid',
    country: 'Spain',
    countryCode: 'ES',
    drivingSide: 'right',
    bbox: [-3.6885, 40.4235, -3.6815, 40.4280],
    description: 'Crisp orthogonal Madrid boulevards with brisk right-hand cars and scooters.',
    trafficProfile: {
      spawnRatePerMin: 36,
      mix: { car: 0.50, motorcycle: 0.22, van: 0.18, truck: 0.10 },
      aggressiveness: 0.48,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'es-barcelona',
    name: 'Eixample (Gràcia)',
    city: 'Barcelona',
    country: 'Spain',
    countryCode: 'ES',
    drivingSide: 'right',
    bbox: [2.1615, 41.3895, 2.1685, 41.3940],
    description: 'World-famous chamfered Eixample grid with dense scooters and one-way avenues.',
    trafficProfile: {
      spawnRatePerMin: 38,
      mix: { car: 0.44, motorcycle: 0.30, van: 0.18, truck: 0.08 },
      aggressiveness: 0.48,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'es-valencia',
    name: 'Eixample / Ruzafa',
    city: 'Valencia',
    country: 'Spain',
    countryCode: 'ES',
    drivingSide: 'right',
    bbox: [-0.3765, 39.4615, -0.3695, 39.4660],
    description: 'Sunny orthogonal Valencia blocks with lively Mediterranean commuter flow.',
    trafficProfile: {
      spawnRatePerMin: 34,
      mix: { car: 0.48, motorcycle: 0.24, van: 0.18, truck: 0.10 },
      aggressiveness: 0.46,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'se-stockholm',
    name: 'Östermalm / Norrmalm',
    city: 'Stockholm',
    country: 'Sweden',
    countryCode: 'SE',
    drivingSide: 'right',
    bbox: [18.0685, 59.3335, 18.0775, 59.3380],
    description: 'Orderly central Stockholm grid with calm, disciplined Nordic right-hand traffic.',
    trafficProfile: {
      spawnRatePerMin: 32,
      mix: { car: 0.56, motorcycle: 0.08, van: 0.24, truck: 0.12 },
      aggressiveness: 0.24,
      baseSpeedKmh: 40,
    },
  },
  {
    id: 'se-gothenburg',
    name: 'Inom Vallgraven',
    city: 'Gothenburg',
    country: 'Sweden',
    countryCode: 'SE',
    drivingSide: 'right',
    bbox: [11.9695, 57.7005, 11.9785, 57.7050],
    description: 'Historic canal-side Gothenburg blocks with balanced commuter and delivery flow.',
    trafficProfile: {
      spawnRatePerMin: 30,
      mix: { car: 0.54, motorcycle: 0.08, van: 0.24, truck: 0.14 },
      aggressiveness: 0.26,
      baseSpeedKmh: 38,
    },
  },
  {
    id: 'se-malmo',
    name: 'Gamla Staden / Triangeln',
    city: 'Malmö',
    country: 'Sweden',
    countryCode: 'SE',
    drivingSide: 'right',
    bbox: [12.9965, 55.5985, 13.0055, 55.6030],
    description: 'Clean southern Swedish downtown grid with disciplined urban traffic.',
    trafficProfile: {
      spawnRatePerMin: 28,
      mix: { car: 0.56, motorcycle: 0.08, van: 0.24, truck: 0.12 },
      aggressiveness: 0.24,
      baseSpeedKmh: 38,
    },
  },
];

const DRIVABLE_HIGHWAYS = new Set([
  'primary',
  'secondary',
  'tertiary',
  'residential',
  'unclassified',
  'primary_link',
  'secondary_link',
  'tertiary_link',
]);

function parseOsmXml(xml) {
  const nodes = new Map();
  const ways = [];

  // Parse nodes
  const nodeRegex = /<node\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/node>)/g;
  let m;
  while ((m = nodeRegex.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[2] || '';
    const id = /id="(\d+)"/.exec(attrs)?.[1];
    const lat = parseFloat(/lat="([^"]+)"/.exec(attrs)?.[1] || 'NaN');
    const lon = parseFloat(/lon="([^"]+)"/.exec(attrs)?.[1] || 'NaN');
    if (!id || Number.isNaN(lat) || Number.isNaN(lon)) continue;
    const tags = {};
    const tagRegex = /<tag\s+k="([^"]+)"\s+v="([^"]+)"\s*\/>/g;
    let tm;
    while ((tm = tagRegex.exec(body)) !== null) {
      tags[tm[1]] = tm[2];
    }
    nodes.set(id, { id, lat, lon, tags });
  }

  // Parse ways
  const wayRegex = /<way\s+([^>]*?)>([\s\S]*?)<\/way>/g;
  while ((m = wayRegex.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[2];
    const id = /id="(\d+)"/.exec(attrs)?.[1];
    if (!id) continue;
    const nds = [];
    const ndRegex = /<nd\s+ref="(\d+)"\s*\/>/g;
    let nm;
    while ((nm = ndRegex.exec(body)) !== null) {
      nds.push(nm[1]);
    }
    const tags = {};
    const tagRegex = /<tag\s+k="([^"]+)"\s+v="([^"]+)"\s*\/>/g;
    let tm;
    while ((tm = tagRegex.exec(body)) !== null) {
      tags[tm[1]] = tm[2];
    }
    ways.push({ id, nds, tags });
  }

  return { nodes, ways };
}

function insideBbox(lon, lat, [minLon, minLat, maxLon, maxLat], pad = 0.0006) {
  return (
    lon >= minLon - pad &&
    lon <= maxLon + pad &&
    lat >= minLat - pad &&
    lat <= maxLat + pad
  );
}

function buildCityDataset(meta, xml) {
  const { nodes, ways } = parseOsmXml(xml);
  const [minLon, minLat, maxLon, maxLat] = meta.bbox;

  // 1. Collect drivable road ways
  const roadWays = ways.filter((w) => {
    const hw = w.tags.highway;
    if (!hw || !DRIVABLE_HIGHWAYS.has(hw)) return false;
    if (w.tags.access === 'private' || w.tags.motor_vehicle === 'no') return false;
    return w.nds.length >= 2;
  });

  // Count how many times each node is referenced across road ways (to find intersections)
  const nodeRefCount = new Map();
  const usedRoadNodes = new Set();

  for (const w of roadWays) {
    const validNds = w.nds.filter((nid) => {
      const n = nodes.get(nid);
      return n && insideBbox(n.lon, n.lat, meta.bbox, 0.0005);
    });
    if (validNds.length < 2) continue;
    w._validNds = validNds;
    for (let i = 0; i < validNds.length; i++) {
      const nid = validNds[i];
      usedRoadNodes.add(nid);
      const bump = i === 0 || i === validNds.length - 1 ? 1 : 2;
      nodeRefCount.set(nid, (nodeRefCount.get(nid) || 0) + bump);
    }
  }

  // Split road ways into segments between intersections (degree >= 3) or endpoints
  const rawSegments = [];
  for (const w of roadWays) {
    const nds = w._validNds;
    if (!nds || nds.length < 2) continue;

    let startIdx = 0;
    for (let i = 1; i < nds.length; i++) {
      const nid = nds[i];
      const isJunction = (nodeRefCount.get(nid) || 0) >= 3 || i === nds.length - 1;
      if (isJunction) {
        const segNodes = nds.slice(startIdx, i + 1);
        if (segNodes.length >= 2 && segNodes[0] !== segNodes[segNodes.length - 1]) {
          const onewayTag = w.tags.oneway;
          const isOneway = onewayTag === 'yes' || onewayTag === '1' || onewayTag === 'true';
          const isReverseOneway = onewayTag === '-1';
          const parsedLanes = parseInt(w.tags.lanes || '', 10);
          const lanes = Number.isFinite(parsedLanes) && parsedLanes > 0 ? Math.min(parsedLanes, 4) : (w.tags.highway === 'primary' || w.tags.highway === 'secondary' ? 2 : 1);

          rawSegments.push({
            wayId: w.id,
            name: w.tags.name || `${w.tags.highway} road`,
            highway: w.tags.highway,
            oneway: isOneway ? 1 : isReverseOneway ? -1 : 0,
            lanes,
            nodes: segNodes,
          });
        }
        startIdx = i;
      }
    }
  }

  // Build adjacency of endpoint nodes and keep ONLY the largest connected component
  const adj = new Map();
  for (const seg of rawSegments) {
    const a = seg.nodes[0];
    const b = seg.nodes[seg.nodes.length - 1];
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a).add(b);
    adj.get(b).add(a);
  }

  const visited = new Set();
  let bestComp = new Set();
  for (const n of adj.keys()) {
    if (visited.has(n)) continue;
    const comp = new Set();
    const q = [n];
    visited.add(n);
    while (q.length) {
      const cur = q.shift();
      comp.add(cur);
      for (const nxt of adj.get(cur) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          q.push(nxt);
        }
      }
    }
    if (comp.size > bestComp.size) bestComp = comp;
  }

  const filteredSegments = rawSegments.filter(
    (s) => bestComp.has(s.nodes[0]) && bestComp.has(s.nodes[s.nodes.length - 1])
  );

  // Deduplicate parallel identical segments
  const seenSegKey = new Set();
  const finalSegments = [];
  const finalNodeMap = new Map();

  for (const seg of filteredSegments) {
    const a = seg.nodes[0];
    const b = seg.nodes[seg.nodes.length - 1];
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (seenSegKey.has(key)) continue;
    seenSegKey.add(key);

    const coords = seg.nodes.map((nid) => {
      const n = nodes.get(nid);
      return [Number(n.lon.toFixed(6)), Number(n.lat.toFixed(6))];
    });

    for (const endId of [a, b]) {
      if (!finalNodeMap.has(endId)) {
        const n = nodes.get(endId);
        finalNodeMap.set(endId, {
          id: endId,
          lon: Number(n.lon.toFixed(6)),
          lat: Number(n.lat.toFixed(6)),
          hasSignalTag: n.tags.highway === 'traffic_signals',
          degree: 0,
        });
      }
      finalNodeMap.get(endId).degree += 1;
    }

    finalSegments.push({
      id: `seg_${finalSegments.length + 1}`,
      from: a,
      to: b,
      name: seg.name,
      highway: seg.highway,
      oneway: seg.oneway,
      lanes: seg.lanes,
      coords,
    });
  }

  // Extract buildings & parks inside bbox for vector terrain layer
  const buildings = [];
  const parks = [];
  for (const w of ways) {
    if (w.nds.length < 4 || w.nds[0] !== w.nds[w.nds.length - 1]) continue;
    const isBuilding = Boolean(w.tags.building);
    const isPark =
      w.tags.leisure === 'park' ||
      w.tags.leisure === 'garden' ||
      w.tags.landuse === 'grass' ||
      w.tags.landuse === 'recreation_ground';
    if (!isBuilding && !isPark) continue;

    const coords = [];
    let anyInside = false;
    for (const nid of w.nds) {
      const n = nodes.get(nid);
      if (!n) continue;
      if (insideBbox(n.lon, n.lat, meta.bbox, 0.0002)) anyInside = true;
      coords.push([Number(n.lon.toFixed(6)), Number(n.lat.toFixed(6))]);
    }
    if (!anyInside || coords.length < 4) continue;

    if (isBuilding && buildings.length < 180) {
      buildings.push({
        id: w.id,
        name: w.tags.name || undefined,
        coords,
      });
    } else if (isPark && parks.length < 40) {
      parks.push({
        id: w.id,
        name: w.tags.name || undefined,
        coords,
      });
    }
  }

  return {
    ...meta,
    center: [
      Number(((minLon + maxLon) / 2).toFixed(6)),
      Number(((minLat + maxLat) / 2).toFixed(6)),
    ],
    nodes: Array.from(finalNodeMap.values()),
    segments: finalSegments,
    buildings,
    parks,
  };
}

async function main() {
  const outDir = path.resolve('src/data/cities');
  fs.mkdirSync(outDir, { recursive: true });

  for (const city of CITIES) {
    const outPath = path.join(outDir, `${city.id}.json`);
    if (fs.existsSync(outPath) && !process.argv.includes('--force')) {
      console.log(`Skipping ${city.id}.json (already exists)`);
      continue;
    }
    const [minLon, minLat, maxLon, maxLat] = city.bbox;
    const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${minLon},${minLat},${maxLon},${maxLat}`;
    console.log(`Fetching ${city.country} — ${city.name}...`);
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TrapPikGame/0.1 (local-dev)' },
    });
    if (!res.ok) {
      throw new Error(`Failed ${city.id}: HTTP ${res.status}`);
    }
    const xml = await res.text();
    const dataset = buildCityDataset(city, xml);
    fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2));
    console.log(
      `  -> Saved ${city.id}.json: ${dataset.nodes.length} nodes, ${dataset.segments.length} road segments, ${dataset.buildings.length} buildings, ${dataset.parks.length} parks`
    );
    // Be polite to OSM API
    await new Promise((r) => setTimeout(r, 1100));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
