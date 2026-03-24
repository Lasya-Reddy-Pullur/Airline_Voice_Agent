/**
 * Server Entry Point
 * Starts the Express server
 */

require('dotenv').config();
const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`\n🛫 Brilyant Voice AI`);
    console.log(`   http://localhost:${PORT}`);
    console.log(`\n   PNRs: ABC123, XYZ789, DEF456\n`);
});
