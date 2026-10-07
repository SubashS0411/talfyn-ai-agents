const mongoose = require('mongoose');

require('dotenv').config({ path: '../.env' }); // or whichever path .env is

const uri = process.env.MONGODB_URL;
if (!uri) {
  console.error("MONGODB_URL is not set in environment variables");
  process.exit(1);
}
mongoose.connect(uri)
  .then(() => {
    console.log("Success!");
    process.exit(0);
  })
  .catch(err => {
    console.error("Error:", err);
    process.exit(1);
  });
