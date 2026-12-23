/* Thwo on Beacon's page mock (`node scripts/page_mock.js <this folder's parent>` in the beacon repo): nothing solved; `?solved=1` has the first room done. */
module.exports = (m) => ({
  docs: {},
  onLoad() { if (m.on("solved")) m.docs.progress = {v: 1, rooms: {grimm: {day: m.today, found: ["grimm1 grimm2 grimm3"]}}, rebuild: null}; },
});
