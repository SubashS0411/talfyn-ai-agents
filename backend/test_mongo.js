const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const uri = process.env.ATLAS_MONGO_URI || process.env.MONGO_URI || process.env.MONGODB_URL;

if (!uri) {
  console.error("No MongoDB URI set in environment variables (ATLAS_MONGO_URI, MONGO_URI, or MONGODB_URL).");
  process.exit(1);
}

const isAtlas = uri.includes('mongodb.net');
const label = isAtlas ? 'MongoDB Atlas Cloud' : 'Local MongoDB';

console.log(`Testing connection to ${label}...`);
console.log(`URI target: ${uri.replace(/:([^:@]{3,})@/, ':****@')}`);

mongoose.connect(uri, { serverSelectionTimeoutMS: 6000 })
  .then(() => {
    console.log(`\n Connected successfully to ${label}!`);
    process.exit(0);
  })
  .catch(err => {
    console.error(`\n Connection failed to ${label}:`);
    console.error(`Error details: ${err.message}`);
    if (isAtlas) {
      console.log('\n--- Diagnostic Recommendations for MongoDB Atlas ---');
      console.log('1. IP Whitelist: Check MongoDB Atlas -> Network Access. Add 0.0.0.0/0 or add your current public IP.');
      console.log('2. Port 27017: If on a private mobile hotspot / college / corporate Wi-Fi, outgoing port 27017 might be blocked.');
      console.log('3. DNS: Ensure your DNS can resolve *.mongodb.net (try setting DNS to 8.8.8.8).');
    }
    process.exit(1);
  });
