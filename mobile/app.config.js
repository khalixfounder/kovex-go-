const app = require('./app.json').expo;

module.exports = {
  ...app,
  ios: {
    ...app.ios,
    config: {
      ...app.ios?.config,
      googleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
    },
  },
  android: {
    ...app.android,
    config: {
      ...app.android?.config,
      googleMaps: {
        ...app.android?.config?.googleMaps,
        apiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
      },
    },
  },
};
