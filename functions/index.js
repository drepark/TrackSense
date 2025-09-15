const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

exports.sendSosNotification = functions.firestore
  .document('sos/{docId}')
  .onCreate((snap, context) => {
    const message = snap.data().message;

    return admin.messaging().sendToTopic('sos-alerts', {
      notification: {
        title: '🚨 SOS Alert',
        body: message,
      },
    });
  });
