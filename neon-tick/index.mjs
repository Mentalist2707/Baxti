// Neon Function: har daqiqada Baxti'ning /api/cron manziliga "turtki" beradi.
export default {
  async fetch() {
    const r = await fetch(process.env.CRON_URL, {
      headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
    });
    return new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json" } });
  },
};
