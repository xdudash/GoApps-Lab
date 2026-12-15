// Flags — the country dataset and the flag renderer.
//
// Every sovereign state is here with its capital and its region, so capital
// questions cover the whole world. `f` is a flag spec for the flags this
// renderer can draw faithfully from shapes alone; a country whose flag carries
// an emblem, a coat of arms or fine detail has `f: null` and is simply never
// asked as a flag question. Drawing those badly would teach the wrong flag,
// which is worse than not asking.
//
// Flag spec types:
//   v / h           vertical or horizontal bands, optional weights `w`
//   cross           nordic cross            cross3   nordic cross with an inner cross
//   swiss           square flag with a centred cross
//   greece          nine stripes with a canton cross
//   triangle        horizontal bands with a hoist triangle (last colour)
//   vertbar         a vertical bar at the hoist, then horizontal bands
//   disc            a disc on a plain field, optional `ox` horizontal offset
//   h_disc          horizontal bands with a centred disc (last colour)
//   star_field      a five-pointed star on a plain field
//   v_star / h_star bands with a centred star (last colour)
//   crescent_field  crescent and star on a plain field
//   crescent_split  a field split vertically, crescent and star over the join
//   crescent_bands  horizontal bands with a centred crescent and star
//   saltire         a diagonal cross dividing four triangles
//   diag_band       a diagonal band with a fimbriation

export const COUNTRIES = [
  { n: "France", cap: "Paris", r: "Europe", f: {"t": "v", "c": ["#002395", "#FFFFFF", "#ED2939"]}, ll: [48.9, 2.3] },
  { n: "Italy", cap: "Rome", r: "Europe", f: {"t": "v", "c": ["#008C45", "#F4F5F0", "#CD212A"]}, ll: [41.9, 12.5] },
  { n: "Ireland", cap: "Dublin", r: "Europe", f: {"t": "v", "c": ["#169B62", "#FFFFFF", "#FF883E"]}, ll: [53.3, -6.3] },
  { n: "Belgium", cap: "Brussels", r: "Europe", f: {"t": "v", "c": ["#000000", "#FDDA24", "#EF3340"]}, ll: [50.8, 4.4] },
  { n: "Romania", cap: "Bucharest", r: "Europe", f: {"t": "v", "c": ["#002B7F", "#FCD116", "#CE1126"]}, ll: [44.4, 26.1] },
  { n: "Netherlands", cap: "Amsterdam", r: "Europe", f: {"t": "h", "c": ["#AE1C28", "#FFFFFF", "#21468B"]}, ll: [52.4, 4.9] },
  { n: "Russia", cap: "Moscow", r: "Europe", f: {"t": "h", "c": ["#FFFFFF", "#0039A6", "#D52B1E"]}, ll: [55.8, 37.6] },
  { n: "Luxembourg", cap: "Luxembourg", r: "Europe", f: {"t": "h", "c": ["#ED2939", "#FFFFFF", "#00A1DE"]}, ll: [49.6, 6.1] },
  { n: "Germany", cap: "Berlin", r: "Europe", f: {"t": "h", "c": ["#000000", "#DD0000", "#FFCE00"]}, ll: [52.5, 13.4] },
  { n: "Austria", cap: "Vienna", r: "Europe", f: {"t": "h", "c": ["#ED2939", "#FFFFFF", "#ED2939"]}, ll: [48.2, 16.4] },
  { n: "Hungary", cap: "Budapest", r: "Europe", f: {"t": "h", "c": ["#CE2939", "#FFFFFF", "#477050"]}, ll: [47.5, 19.0] },
  { n: "Bulgaria", cap: "Sofia", r: "Europe", f: {"t": "h", "c": ["#FFFFFF", "#00966E", "#D62612"]}, ll: [42.7, 23.3] },
  { n: "Lithuania", cap: "Vilnius", r: "Europe", f: {"t": "h", "c": ["#FDB913", "#006A44", "#C1272D"]}, ll: [54.7, 25.3] },
  { n: "Estonia", cap: "Tallinn", r: "Europe", f: {"t": "h", "c": ["#0072CE", "#000000", "#FFFFFF"]}, ll: [59.4, 24.8] },
  { n: "Armenia", cap: "Yerevan", r: "Europe", f: {"t": "h", "c": ["#D90012", "#0033A0", "#F2A800"]}, ll: [40.2, 44.5] },
  { n: "Latvia", cap: "Riga", r: "Europe", f: {"t": "h", "c": ["#9E3039", "#FFFFFF", "#9E3039"], "w": [2, 1, 2]}, ll: [56.9, 24.1] },
  { n: "Ukraine", cap: "Kyiv", r: "Europe", f: {"t": "h", "c": ["#0057B7", "#FFD700"]}, ll: [50.5, 30.5] },
  { n: "Poland", cap: "Warsaw", r: "Europe", f: {"t": "h", "c": ["#FFFFFF", "#DC143C"]}, ll: [52.2, 21.0] },
  { n: "Monaco", cap: "Monaco", r: "Europe", f: {"t": "h", "c": ["#CE1126", "#FFFFFF"]}, ll: [43.7, 7.4] },
  { n: "Denmark", cap: "Copenhagen", r: "Europe", f: {"t": "cross", "c": ["#C8102E", "#FFFFFF"]}, ll: [55.7, 12.6] },
  { n: "Sweden", cap: "Stockholm", r: "Europe", f: {"t": "cross", "c": ["#006AA7", "#FECC00"]}, ll: [59.3, 18.1] },
  { n: "Finland", cap: "Helsinki", r: "Europe", f: {"t": "cross", "c": ["#FFFFFF", "#003580"]}, ll: [60.2, 24.9] },
  { n: "Iceland", cap: "Reykjavík", r: "Europe", f: {"t": "cross3", "c": ["#02529C", "#FFFFFF", "#DC1E35"]}, ll: [64.1, -21.9] },
  { n: "Norway", cap: "Oslo", r: "Europe", f: {"t": "cross3", "c": ["#BA0C2F", "#FFFFFF", "#00205B"]}, ll: [59.9, 10.8] },
  { n: "Switzerland", cap: "Bern", r: "Europe", f: {"t": "swiss", "c": ["#D52B1E", "#FFFFFF"]}, ll: [46.9, 7.4] },
  { n: "Greece", cap: "Athens", r: "Europe", f: {"t": "greece", "c": ["#0D5EAF", "#FFFFFF"]}, ll: [38.0, 23.7] },
  { n: "Czechia", cap: "Prague", r: "Europe", f: {"t": "triangle", "c": ["#FFFFFF", "#D7141A", "#11457E"]}, ll: [50.1, 14.4] },
  { n: "Azerbaijan", cap: "Baku", r: "Europe", f: {"t": "crescent_bands", "c": ["#0092BC", "#E4002B", "#00AE65", "#FFFFFF"]}, ll: [40.4, 49.9] },
  { n: "United Kingdom", cap: "London", r: "Europe", f: null, ll: [51.5, -0.1] },
  { n: "Spain", cap: "Madrid", r: "Europe", f: null, ll: [40.4, -3.7] },
  { n: "Portugal", cap: "Lisbon", r: "Europe", f: null, ll: [38.7, -9.1] },
  { n: "Slovakia", cap: "Bratislava", r: "Europe", f: null, ll: [48.1, 17.1] },
  { n: "Slovenia", cap: "Ljubljana", r: "Europe", f: null, ll: [46.1, 14.5] },
  { n: "Croatia", cap: "Zagreb", r: "Europe", f: null, ll: [45.8, 16.0] },
  { n: "Serbia", cap: "Belgrade", r: "Europe", f: null, ll: [44.8, 20.5] },
  { n: "Bosnia and Herzegovina", cap: "Sarajevo", r: "Europe", f: null, ll: [43.9, 18.4] },
  { n: "North Macedonia", cap: "Skopje", r: "Europe", f: null, ll: [42.0, 21.4] },
  { n: "Albania", cap: "Tirana", r: "Europe", f: null, ll: [41.3, 19.8] },
  { n: "Montenegro", cap: "Podgorica", r: "Europe", f: null, ll: [42.4, 19.3] },
  { n: "Moldova", cap: "Chișinău", r: "Europe", f: null, ll: [47.0, 28.9] },
  { n: "Belarus", cap: "Minsk", r: "Europe", f: null, ll: [53.9, 27.6] },
  { n: "Georgia", cap: "Tbilisi", r: "Europe", f: null, ll: [41.7, 44.8] },
  { n: "Malta", cap: "Valletta", r: "Europe", f: null, ll: [35.9, 14.5] },
  { n: "Cyprus", cap: "Nicosia", r: "Europe", f: null, ll: [35.2, 33.4] },
  { n: "Andorra", cap: "Andorra la Vella", r: "Europe", f: null, ll: [42.5, 1.5] },
  { n: "San Marino", cap: "San Marino", r: "Europe", f: null, ll: [43.9, 12.4] },
  { n: "Liechtenstein", cap: "Vaduz", r: "Europe", f: null, ll: [47.1, 9.5] },
  { n: "Vatican City", cap: "Vatican City", r: "Europe", f: null, ll: [41.9, 12.5] },
  { n: "Nigeria", cap: "Abuja", r: "Africa", f: {"t": "v", "c": ["#008751", "#FFFFFF", "#008751"]}, ll: [9.1, 7.4] },
  { n: "Mali", cap: "Bamako", r: "Africa", f: {"t": "v", "c": ["#14B53A", "#FCD116", "#CE1126"]}, ll: [12.6, -8.0] },
  { n: "Guinea", cap: "Conakry", r: "Africa", f: {"t": "v", "c": ["#CE1126", "#FCD116", "#009460"]}, ll: [9.6, -13.6] },
  { n: "Ivory Coast", cap: "Yamoussoukro", r: "Africa", f: {"t": "v", "c": ["#F77F00", "#FFFFFF", "#009E60"]}, ll: [6.8, -5.3] },
  { n: "Chad", cap: "N'Djamena", r: "Africa", f: {"t": "v", "c": ["#002664", "#FECB00", "#C60C30"]}, ll: [12.1, 15.0] },
  { n: "Gabon", cap: "Libreville", r: "Africa", f: {"t": "h", "c": ["#009E60", "#FCD116", "#3A75C4"]}, ll: [0.4, 9.4] },
  { n: "Sierra Leone", cap: "Freetown", r: "Africa", f: {"t": "h", "c": ["#1EB53A", "#FFFFFF", "#0072C6"]}, ll: [8.5, -13.2] },
  { n: "Mauritius", cap: "Port Louis", r: "Africa", f: {"t": "h", "c": ["#EA2839", "#1A206D", "#FFD500", "#00A551"]}, ll: [-20.2, 57.5] },
  { n: "Botswana", cap: "Gaborone", r: "Africa", f: {"t": "h", "c": ["#6DA9D2", "#FFFFFF", "#000000", "#FFFFFF", "#6DA9D2"], "w": [3, 1, 2, 1, 3]}, ll: [-24.6, 25.9] },
  { n: "Gambia", cap: "Banjul", r: "Africa", f: {"t": "h", "c": ["#CE1126", "#FFFFFF", "#0C1C8C", "#FFFFFF", "#3A7728"], "w": [6, 1, 4, 1, 6]}, ll: [13.5, -16.6] },
  { n: "Senegal", cap: "Dakar", r: "Africa", f: {"t": "v_star", "c": ["#00853F", "#FDEF42", "#E31B23", "#00853F"]}, ll: [14.7, -17.4] },
  { n: "Cameroon", cap: "Yaoundé", r: "Africa", f: {"t": "v_star", "c": ["#007A5E", "#CE1126", "#FCD116", "#FCD116"]}, ll: [3.9, 11.5] },
  { n: "Ghana", cap: "Accra", r: "Africa", f: {"t": "h_star", "c": ["#CE1126", "#FCD116", "#006B3F", "#000000"]}, ll: [5.6, -0.2] },
  { n: "Burkina Faso", cap: "Ouagadougou", r: "Africa", f: {"t": "h_star", "c": ["#EF2B2D", "#009E49", "#FCD116"]}, ll: [12.4, -1.5] },
  { n: "Niger", cap: "Niamey", r: "Africa", f: {"t": "h_disc", "c": ["#E05206", "#FFFFFF", "#0DB02B", "#E05206"]}, ll: [13.5, 2.1] },
  { n: "Sudan", cap: "Khartoum", r: "Africa", f: {"t": "triangle", "c": ["#D21034", "#FFFFFF", "#000000", "#007229"]}, ll: [15.6, 32.5] },
  { n: "Madagascar", cap: "Antananarivo", r: "Africa", f: {"t": "vertbar", "c": ["#FFFFFF", "#FC3D32", "#007E3A"]}, ll: [-18.9, 47.5] },
  { n: "Benin", cap: "Porto-Novo", r: "Africa", f: {"t": "vertbar", "c": ["#008751", "#FCD116", "#E8112D"]}, ll: [6.5, 2.6] },
  { n: "Somalia", cap: "Mogadishu", r: "Africa", f: {"t": "star_field", "c": ["#4189DD", "#FFFFFF"]}, ll: [2.0, 45.3] },
  { n: "Algeria", cap: "Algiers", r: "Africa", f: {"t": "crescent_split", "c": ["#006233", "#FFFFFF", "#D21034"]}, ll: [36.8, 3.1] },
  { n: "Egypt", cap: "Cairo", r: "Africa", f: null, ll: [30.0, 31.2] },
  { n: "South Africa", cap: "Pretoria", r: "Africa", f: null, ll: [-25.7, 28.2] },
  { n: "Kenya", cap: "Nairobi", r: "Africa", f: null, ll: [-1.3, 36.8] },
  { n: "Ethiopia", cap: "Addis Ababa", r: "Africa", f: null, ll: [9.0, 38.8] },
  { n: "Morocco", cap: "Rabat", r: "Africa", f: null, ll: [34.0, -6.8] },
  { n: "Tunisia", cap: "Tunis", r: "Africa", f: null, ll: [36.8, 10.2] },
  { n: "Libya", cap: "Tripoli", r: "Africa", f: null, ll: [32.9, 13.2] },
  { n: "Democratic Republic of the Congo", cap: "Kinshasa", r: "Africa", f: null, ll: [-4.3, 15.3] },
  { n: "Republic of the Congo", cap: "Brazzaville", r: "Africa", f: null, ll: [-4.3, 15.3] },
  { n: "Angola", cap: "Luanda", r: "Africa", f: null, ll: [-8.8, 13.2] },
  { n: "Zambia", cap: "Lusaka", r: "Africa", f: null, ll: [-15.4, 28.3] },
  { n: "Zimbabwe", cap: "Harare", r: "Africa", f: null, ll: [-17.8, 31.0] },
  { n: "Namibia", cap: "Windhoek", r: "Africa", f: null, ll: [-22.6, 17.1] },
  { n: "Mozambique", cap: "Maputo", r: "Africa", f: null, ll: [-25.9, 32.6] },
  { n: "Tanzania", cap: "Dodoma", r: "Africa", f: null, ll: [-6.2, 35.7] },
  { n: "Uganda", cap: "Kampala", r: "Africa", f: null, ll: [0.3, 32.6] },
  { n: "Rwanda", cap: "Kigali", r: "Africa", f: null, ll: [-1.9, 30.1] },
  { n: "Burundi", cap: "Gitega", r: "Africa", f: null, ll: [-3.4, 29.9] },
  { n: "Malawi", cap: "Lilongwe", r: "Africa", f: null, ll: [-13.9, 33.8] },
  { n: "Togo", cap: "Lomé", r: "Africa", f: null, ll: [6.2, 1.2] },
  { n: "Liberia", cap: "Monrovia", r: "Africa", f: null, ll: [6.3, -10.8] },
  { n: "Guinea-Bissau", cap: "Bissau", r: "Africa", f: null, ll: [11.9, -15.6] },
  { n: "Mauritania", cap: "Nouakchott", r: "Africa", f: null, ll: [18.1, -16.0] },
  { n: "Djibouti", cap: "Djibouti", r: "Africa", f: null, ll: [11.6, 43.1] },
  { n: "Eritrea", cap: "Asmara", r: "Africa", f: null, ll: [15.3, 38.9] },
  { n: "Central African Republic", cap: "Bangui", r: "Africa", f: null, ll: [4.4, 18.6] },
  { n: "Equatorial Guinea", cap: "Malabo", r: "Africa", f: null, ll: [3.8, 8.8] },
  { n: "São Tomé and Príncipe", cap: "São Tomé", r: "Africa", f: null, ll: [0.3, 6.7] },
  { n: "Cape Verde", cap: "Praia", r: "Africa", f: null, ll: [14.9, -23.5] },
  { n: "Comoros", cap: "Moroni", r: "Africa", f: null, ll: [-11.7, 43.3] },
  { n: "Seychelles", cap: "Victoria", r: "Africa", f: null, ll: [-4.6, 55.5] },
  { n: "Lesotho", cap: "Maseru", r: "Africa", f: null, ll: [-29.3, 27.5] },
  { n: "Eswatini", cap: "Mbabane", r: "Africa", f: null, ll: [-26.3, 31.1] },
  { n: "South Sudan", cap: "Juba", r: "Africa", f: null, ll: [4.9, 31.6] },
  { n: "Japan", cap: "Tokyo", r: "Asia", f: {"t": "disc", "c": ["#FFFFFF", "#BC002D"]}, ll: [35.7, 139.7] },
  { n: "Bangladesh", cap: "Dhaka", r: "Asia", f: {"t": "disc", "c": ["#006A4E", "#F42A41"], "ox": -0.06}, ll: [23.8, 90.4] },
  { n: "Palau", cap: "Ngerulmud", r: "Oceania", f: {"t": "disc", "c": ["#4AADD6", "#FFDE00"], "ox": -0.08}, ll: [7.5, 134.6] },
  { n: "Indonesia", cap: "Jakarta", r: "Asia", f: {"t": "h", "c": ["#CE1126", "#FFFFFF"]}, ll: [-6.2, 106.8] },
  { n: "Yemen", cap: "Sana'a", r: "Asia", f: {"t": "h", "c": ["#CE1126", "#FFFFFF", "#000000"]}, ll: [15.4, 44.2] },
  { n: "Thailand", cap: "Bangkok", r: "Asia", f: {"t": "h", "c": ["#A51931", "#F4F5F8", "#2D2A4A", "#F4F5F8", "#A51931"], "w": [1, 1, 2, 1, 1]}, ll: [13.8, 100.5] },
  { n: "Laos", cap: "Vientiane", r: "Asia", f: {"t": "h_disc", "c": ["#CE1126", "#002868", "#CE1126", "#FFFFFF"], "w": [1, 2, 1]}, ll: [18.0, 102.6] },
  { n: "Vietnam", cap: "Hanoi", r: "Asia", f: {"t": "star_field", "c": ["#DA251D", "#FFFF00"]}, ll: [21.0, 105.8] },
  { n: "Turkey", cap: "Ankara", r: "Asia", f: {"t": "crescent_field", "c": ["#E30A17", "#FFFFFF"]}, ll: [39.9, 32.9] },
  { n: "United Arab Emirates", cap: "Abu Dhabi", r: "Asia", f: {"t": "vertbar", "c": ["#FF0000", "#00732F", "#FFFFFF", "#000000"]}, ll: [24.5, 54.4] },
  { n: "Kuwait", cap: "Kuwait City", r: "Asia", f: {"t": "triangle", "c": ["#007A3D", "#FFFFFF", "#CE1126", "#000000"]}, ll: [29.4, 48.0] },
  { n: "China", cap: "Beijing", r: "Asia", f: null, ll: [39.9, 116.4] },
  { n: "India", cap: "New Delhi", r: "Asia", f: null, ll: [28.6, 77.2] },
  { n: "Pakistan", cap: "Islamabad", r: "Asia", f: null, ll: [33.7, 73.1] },
  { n: "South Korea", cap: "Seoul", r: "Asia", f: null, ll: [37.6, 127.0] },
  { n: "North Korea", cap: "Pyongyang", r: "Asia", f: null, ll: [39.0, 125.8] },
  { n: "Philippines", cap: "Manila", r: "Asia", f: null, ll: [14.6, 121.0] },
  { n: "Malaysia", cap: "Kuala Lumpur", r: "Asia", f: null, ll: [3.1, 101.7] },
  { n: "Singapore", cap: "Singapore", r: "Asia", f: null, ll: [1.3, 103.8] },
  { n: "Myanmar", cap: "Naypyidaw", r: "Asia", f: null, ll: [19.8, 96.1] },
  { n: "Cambodia", cap: "Phnom Penh", r: "Asia", f: null, ll: [11.6, 104.9] },
  { n: "Nepal", cap: "Kathmandu", r: "Asia", f: null, ll: [27.7, 85.3] },
  { n: "Sri Lanka", cap: "Sri Jayawardenepura Kotte", r: "Asia", f: null, ll: [6.9, 79.9] },
  { n: "Afghanistan", cap: "Kabul", r: "Asia", f: null, ll: [34.5, 69.2] },
  { n: "Iran", cap: "Tehran", r: "Asia", f: null, ll: [35.7, 51.4] },
  { n: "Iraq", cap: "Baghdad", r: "Asia", f: null, ll: [33.3, 44.4] },
  { n: "Saudi Arabia", cap: "Riyadh", r: "Asia", f: null, ll: [24.7, 46.7] },
  { n: "Qatar", cap: "Doha", r: "Asia", f: null, ll: [25.3, 51.5] },
  { n: "Bahrain", cap: "Manama", r: "Asia", f: null, ll: [26.2, 50.6] },
  { n: "Oman", cap: "Muscat", r: "Asia", f: null, ll: [23.6, 58.4] },
  { n: "Jordan", cap: "Amman", r: "Asia", f: null, ll: [31.9, 35.9] },
  { n: "Lebanon", cap: "Beirut", r: "Asia", f: null, ll: [33.9, 35.5] },
  { n: "Syria", cap: "Damascus", r: "Asia", f: null, ll: [33.5, 36.3] },
  { n: "Israel", cap: "Jerusalem", r: "Asia", f: null, ll: [31.8, 35.2] },
  { n: "Kazakhstan", cap: "Astana", r: "Asia", f: null, ll: [51.2, 71.4] },
  { n: "Uzbekistan", cap: "Tashkent", r: "Asia", f: null, ll: [41.3, 69.2] },
  { n: "Turkmenistan", cap: "Ashgabat", r: "Asia", f: null, ll: [37.9, 58.4] },
  { n: "Kyrgyzstan", cap: "Bishkek", r: "Asia", f: null, ll: [42.9, 74.6] },
  { n: "Tajikistan", cap: "Dushanbe", r: "Asia", f: null, ll: [38.6, 68.8] },
  { n: "Mongolia", cap: "Ulaanbaatar", r: "Asia", f: null, ll: [47.9, 106.9] },
  { n: "Bhutan", cap: "Thimphu", r: "Asia", f: null, ll: [27.5, 89.6] },
  { n: "Maldives", cap: "Malé", r: "Asia", f: null, ll: [4.2, 73.5] },
  { n: "Brunei", cap: "Bandar Seri Begawan", r: "Asia", f: null, ll: [4.9, 114.9] },
  { n: "Timor-Leste", cap: "Dili", r: "Asia", f: null, ll: [-8.6, 125.6] },
  { n: "Peru", cap: "Lima", r: "Americas", f: {"t": "v", "c": ["#D91023", "#FFFFFF", "#D91023"]}, ll: [-12.0, -77.0] },
  { n: "Colombia", cap: "Bogotá", r: "Americas", f: {"t": "h", "c": ["#FCD116", "#003893", "#CE1126"], "w": [2, 1, 1]}, ll: [4.7, -74.1] },
  { n: "Bolivia", cap: "Sucre", r: "Americas", f: {"t": "h", "c": ["#D52B1E", "#F9E300", "#007934"]}, ll: [-19.0, -65.3] },
  { n: "Costa Rica", cap: "San José", r: "Americas", f: {"t": "h", "c": ["#002B7F", "#FFFFFF", "#CE1126", "#FFFFFF", "#002B7F"], "w": [1, 1, 2, 1, 1]}, ll: [9.9, -84.1] },
  { n: "Bahamas", cap: "Nassau", r: "Americas", f: {"t": "triangle", "c": ["#00ABC9", "#FFC72C", "#00ABC9", "#000000"]}, ll: [25.1, -77.3] },
  { n: "Jamaica", cap: "Kingston", r: "Americas", f: {"t": "saltire", "c": ["#009B3A", "#FED100", "#000000"]}, ll: [18.0, -76.8] },
  { n: "Trinidad and Tobago", cap: "Port of Spain", r: "Americas", f: {"t": "diag_band", "c": ["#DA1A35", "#FFFFFF", "#000000"]}, ll: [10.7, -61.5] },
  { n: "United States", cap: "Washington, D.C.", r: "Americas", f: null, ll: [38.9, -77.0] },
  { n: "Canada", cap: "Ottawa", r: "Americas", f: null, ll: [45.4, -75.7] },
  { n: "Mexico", cap: "Mexico City", r: "Americas", f: null, ll: [19.4, -99.1] },
  { n: "Brazil", cap: "Brasília", r: "Americas", f: null, ll: [-15.8, -47.9] },
  { n: "Argentina", cap: "Buenos Aires", r: "Americas", f: null, ll: [-34.6, -58.4] },
  { n: "Chile", cap: "Santiago", r: "Americas", f: null, ll: [-33.5, -70.7] },
  { n: "Venezuela", cap: "Caracas", r: "Americas", f: null, ll: [10.5, -66.9] },
  { n: "Ecuador", cap: "Quito", r: "Americas", f: null, ll: [-0.2, -78.5] },
  { n: "Paraguay", cap: "Asunción", r: "Americas", f: null, ll: [-25.3, -57.6] },
  { n: "Uruguay", cap: "Montevideo", r: "Americas", f: null, ll: [-34.9, -56.2] },
  { n: "Guyana", cap: "Georgetown", r: "Americas", f: null, ll: [6.8, -58.2] },
  { n: "Suriname", cap: "Paramaribo", r: "Americas", f: null, ll: [5.9, -55.2] },
  { n: "Cuba", cap: "Havana", r: "Americas", f: null, ll: [23.1, -82.4] },
  { n: "Haiti", cap: "Port-au-Prince", r: "Americas", f: null, ll: [18.5, -72.3] },
  { n: "Dominican Republic", cap: "Santo Domingo", r: "Americas", f: null, ll: [18.5, -69.9] },
  { n: "Panama", cap: "Panama City", r: "Americas", f: null, ll: [9.0, -79.5] },
  { n: "Nicaragua", cap: "Managua", r: "Americas", f: null, ll: [12.1, -86.3] },
  { n: "Honduras", cap: "Tegucigalpa", r: "Americas", f: null, ll: [14.1, -87.2] },
  { n: "Guatemala", cap: "Guatemala City", r: "Americas", f: null, ll: [14.6, -90.5] },
  { n: "El Salvador", cap: "San Salvador", r: "Americas", f: null, ll: [13.7, -89.2] },
  { n: "Belize", cap: "Belmopan", r: "Americas", f: null, ll: [17.3, -88.8] },
  { n: "Barbados", cap: "Bridgetown", r: "Americas", f: null, ll: [13.1, -59.6] },
  { n: "Australia", cap: "Canberra", r: "Oceania", f: null, ll: [-35.3, 149.1] },
  { n: "New Zealand", cap: "Wellington", r: "Oceania", f: null, ll: [-41.3, 174.8] },
  { n: "Papua New Guinea", cap: "Port Moresby", r: "Oceania", f: null, ll: [-9.5, 147.2] },
  { n: "Fiji", cap: "Suva", r: "Oceania", f: null, ll: [-18.1, 178.4] },
  { n: "Solomon Islands", cap: "Honiara", r: "Oceania", f: null, ll: [-9.4, 159.9] },
  { n: "Vanuatu", cap: "Port Vila", r: "Oceania", f: null, ll: [-17.7, 168.3] },
  { n: "Samoa", cap: "Apia", r: "Oceania", f: null, ll: [-13.8, -171.8] },
  { n: "Tonga", cap: "Nuku'alofa", r: "Oceania", f: null, ll: [-21.1, -175.2] },
  { n: "Kiribati", cap: "Tarawa", r: "Oceania", f: null, ll: [1.3, 173.0] },
  { n: "Micronesia", cap: "Palikir", r: "Oceania", f: null, ll: [6.9, 158.2] },
  { n: "Marshall Islands", cap: "Majuro", r: "Oceania", f: null, ll: [7.1, 171.4] },
  { n: "Nauru", cap: "Yaren", r: "Oceania", f: null, ll: [-0.5, 166.9] },
  { n: "Tuvalu", cap: "Funafuti", r: "Oceania", f: null, ll: [-8.5, 179.2] }
];

export const REGIONS = ['Europe', 'Africa', 'Asia', 'Americas', 'Oceania'];

/** A colour per region, used everywhere the region appears. Colour is the
 *  fastest way to teach a grouping to someone who cannot read fast yet. */
export const REGION_COLOUR = {
  All:      '#6C8CFF',
  Europe:   '#4AA3FF',
  Africa:   '#FF9F2E',
  Asia:     '#FF5E7A',
  Americas: '#37D67A',
  Oceania:  '#B46CFF'
};

/** Countries a child is likely to have met already: the Easy level is built
 *  from these, so a first run is a run you can actually finish. */
const WELL_KNOWN = new Set([
  'France','Italy','Ireland','Belgium','Netherlands','Russia','Germany','Austria',
  'Hungary','Poland','Ukraine','Sweden','Norway','Denmark','Finland','Iceland',
  'Switzerland','Greece','Czechia','Portugal','Spain','United Kingdom','Romania',
  'Bulgaria','Croatia','Serbia','Turkey','Monaco','Luxembourg',
  'Egypt','South Africa','Nigeria','Kenya','Morocco','Ethiopia','Ghana','Algeria',
  'Tunisia','Tanzania','Senegal','Mali',
  'China','Japan','India','Pakistan','Indonesia','Thailand','Vietnam','Philippines',
  'Malaysia','Singapore','South Korea','North Korea','Saudi Arabia','Israel','Iran',
  'Iraq','United Arab Emirates','Kazakhstan','Mongolia','Nepal','Bangladesh','Qatar',
  'United States','Canada','Mexico','Brazil','Argentina','Chile','Peru','Colombia',
  'Venezuela','Cuba','Jamaica','Bolivia','Ecuador','Uruguay','Panama','Costa Rica',
  'Australia','New Zealand','Fiji'
]);

export const isEasy = c => WELL_KNOWN.has(c.n);
export const EASY_COUNTRIES = COUNTRIES.filter(isEasy);
export const EASY_WITH_FLAG = EASY_COUNTRIES.filter(c => c.f);

/** Two countries can share a flag exactly — Indonesia and Monaco are both a red
 *  band over a white one. Asking either as a flag question produces a question
 *  with two right answers, so neither is ever asked that way. They still appear
 *  in the atlas and in capital questions. */
const signature = c => c.f.t + '|' + (c.f.w || []).join('.') + '|' +
  c.f.c.map(x => x.toUpperCase()).join(',');

const SEEN = {};
for (const c of COUNTRIES) {
  if (!c.f) continue;
  const k = signature(c);
  (SEEN[k] = SEEN[k] || []).push(c.n);
}
export const AMBIGUOUS = new Set(
  Object.values(SEEN).filter(list => list.length > 1).flat());

/** Countries that can be asked as a flag question. */
export const WITH_FLAG = COUNTRIES.filter(c => c.f && !AMBIGUOUS.has(c.n));

/** Flags that look alike are the whole product: a quiz whose distractors are
 *  random is trivial. Similarity scores shared layout and shared colours. */
export function similar(country, pool = WITH_FLAG) {
  if (!country.f) {
    return pool.filter(c => c.n !== country.n && c.r === country.r)
               .concat(pool.filter(c => c.n !== country.n && c.r !== country.r));
  }
  const key = c => c.f.c.map(x => x.toUpperCase()).sort().join('|');
  const k = key(country);
  const mine = new Set(country.f.c.map(x => x.toUpperCase()));
  return pool
    .filter(c => c.n !== country.n && c.f)
    .map(c => {
      let s = 0;
      if (c.f.t === country.f.t) s += 3;
      if (key(c) === k) s += 6;
      else s += c.f.c.filter(x => mine.has(x.toUpperCase())).length;
      if (c.r === country.r) s += 1;
      return { c, s };
    })
    .sort((x, y) => y.s - x.s)
    .map(x => x.c);
}

/** Countries from the same region, for capital-question distractors. */
export function sameRegion(country, pool = COUNTRIES) {
  const near = pool.filter(c => c.n !== country.n && c.r === country.r);
  const far = pool.filter(c => c.n !== country.n && c.r !== country.r);
  return near.concat(far);
}

/* ------------------------------------------------------------- rendering */
const W = 108, H = 72;

const rect = (x, y, w, h, fill) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

function starPath(cx, cy, r, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.4 : r;
    const a = rot + i * Math.PI / 5;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return pts.join(' ');
}

const star = (cx, cy, r, fill) =>
  `<polygon points="${starPath(cx, cy, r)}" fill="${fill}"/>`;

/** A crescent drawn as one disc with a second disc cut out of it. */
function crescent(cx, cy, r, fill, id) {
  return `<mask id="m${id}">
      <rect x="0" y="0" width="${W}" height="${H}" fill="#000"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>
      <circle cx="${cx + r * 0.34}" cy="${cy}" r="${r * 0.82}" fill="#000"/>
    </mask>
    <rect x="0" y="0" width="${W}" height="${H}" fill="${fill}" mask="url(#m${id})"/>`;
}

function bands(c, w, horizontal) {
  const wts = w || c.map(() => 1);
  const total = wts.reduce((a, b) => a + b, 0);
  let off = 0, out = '';
  c.forEach((col, i) => {
    const size = (horizontal ? H : W) * wts[i] / total;
    out += horizontal ? rect(0, off, W, size + 0.4, col) : rect(off, 0, size + 0.4, H, col);
    off += size;
  });
  return out;
}

let uid = 0;

export function flagSVG(f, cls = '') {
  if (!f) return '';
  const id = ++uid;
  const c = f.c;
  let inner = '';

  switch (f.t) {
    case 'v': inner = bands(c, f.w, false); break;
    case 'h': inner = bands(c, f.w, true); break;

    case 'cross': {
      const bar = H * 0.22, cx = W * 0.36;
      inner = rect(0, 0, W, H, c[0]) +
        rect(cx - bar / 2, 0, bar, H, c[1]) + rect(0, H / 2 - bar / 2, W, bar, c[1]);
      break;
    }
    case 'cross3': {
      const bar = H * 0.26, inn = bar * 0.42, cx = W * 0.36;
      inner = rect(0, 0, W, H, c[0]) +
        rect(cx - bar / 2, 0, bar, H, c[1]) + rect(0, H / 2 - bar / 2, W, bar, c[1]) +
        rect(cx - inn / 2, 0, inn, H, c[2]) + rect(0, H / 2 - inn / 2, W, inn, c[2]);
      break;
    }
    case 'swiss': {
      const s = H, x0 = (W - s) / 2, bar = s * 0.2;
      inner = rect(x0, 0, s, s, c[0]) +
        rect(x0 + s / 2 - bar / 2, s * 0.2, bar, s * 0.6, c[1]) +
        rect(x0 + s * 0.2, s / 2 - bar / 2, s * 0.6, bar, c[1]);
      break;
    }
    case 'greece': {
      const sh = H / 9;
      inner = rect(0, 0, W, H, c[1]);
      for (let i = 0; i < 9; i += 2) inner += rect(0, i * sh, W, sh + 0.4, c[0]);
      const cs = sh * 5, bar = sh;
      inner += rect(0, 0, cs, cs, c[0]) +
        rect(cs / 2 - bar / 2, 0, bar, cs, c[1]) + rect(0, cs / 2 - bar / 2, cs, bar, c[1]);
      break;
    }
    case 'triangle': {
      const cols = c.slice(0, -1);
      inner = bands(cols, f.w, true) +
        `<polygon points="0,0 ${W * 0.46},${H / 2} 0,${H}" fill="${c[c.length - 1]}"/>`;
      break;
    }
    case 'vertbar': {
      inner = bands(c.slice(1), f.w, true) + rect(0, 0, W / 3, H, c[0]);
      break;
    }
    case 'disc': {
      const ox = (f.ox || 0) * W;
      inner = rect(0, 0, W, H, c[0]) +
        `<circle cx="${W / 2 + ox}" cy="${H / 2}" r="${H * 0.28}" fill="${c[1]}"/>`;
      break;
    }
    case 'h_disc': {
      inner = bands(c.slice(0, -1), f.w, true) +
        `<circle cx="${W / 2}" cy="${H / 2}" r="${H * 0.21}" fill="${c[c.length - 1]}"/>`;
      break;
    }
    case 'star_field':
      inner = rect(0, 0, W, H, c[0]) + star(W / 2, H / 2, H * 0.3, c[1]);
      break;
    case 'v_star':
      inner = bands(c.slice(0, -1), f.w, false) + star(W / 2, H / 2, H * 0.22, c[c.length - 1]);
      break;
    case 'h_star':
      inner = bands(c.slice(0, -1), f.w, true) + star(W / 2, H / 2, H * 0.22, c[c.length - 1]);
      break;
    case 'crescent_field':
      inner = rect(0, 0, W, H, c[0]) + crescent(W * 0.42, H / 2, H * 0.26, c[1], id) +
        star(W * 0.6, H / 2, H * 0.12, c[1]);
      break;
    case 'crescent_split':
      inner = rect(0, 0, W / 2, H, c[0]) + rect(W / 2, 0, W / 2, H, c[1]) +
        crescent(W * 0.46, H / 2, H * 0.26, c[2], id) + star(W * 0.56, H / 2, H * 0.13, c[2]);
      break;
    case 'crescent_bands':
      inner = bands(c.slice(0, -1), f.w, true) +
        crescent(W * 0.44, H / 2, H * 0.2, c[c.length - 1], id) +
        star(W * 0.58, H / 2, H * 0.1, c[c.length - 1]);
      break;
    case 'saltire': {
      inner = rect(0, 0, W, H, c[2]) +
        `<polygon points="0,0 ${W},0 ${W / 2},${H / 2}" fill="${c[0]}"/>` +
        `<polygon points="0,${H} ${W},${H} ${W / 2},${H / 2}" fill="${c[0]}"/>` +
        `<path d="M0,0 L${W},${H} M${W},0 L0,${H}" stroke="${c[1]}" stroke-width="${H * 0.18}"/>`;
      break;
    }
    case 'diag_band':
      inner = rect(0, 0, W, H, c[0]) +
        `<path d="M${W * 0.02},0 L${W},${H}" stroke="${c[1]}" stroke-width="${H * 0.42}"/>` +
        `<path d="M${W * 0.02},0 L${W},${H}" stroke="${c[2]}" stroke-width="${H * 0.26}"/>`;
      break;
    default:
      inner = rect(0, 0, W, H, c[0] || '#333');
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="${cls}" width="100%" height="100%" ` +
    `preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${inner}` +
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="none" ` +
    `stroke="rgba(255,255,255,.18)"/></svg>`;
}
