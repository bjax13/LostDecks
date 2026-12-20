"use strict";

const { getFirestore } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { assertSiteAdmin } = require("./adminCollections");
const {
  CONFIG_DOC_PATH,
  GLOBAL_COUNTERS_DOC,
  USAGE_COLLECTION,
  loadAiPhotoImportCaps,
} = require("./aiPhotoImportConfig");
const { USAGE_DOC_FETCH_LIMIT, buildAdminImportsReport } = require("./buildAdminImportsReport");

async function getAdminImportsReportHandler(request, deps = {}) {
  assertSiteAdmin(request);

  const db = deps.db || getFirestore();
  const nowMs = typeof deps.nowMs === "number" ? deps.nowMs : Date.now();

  const [caps, configSnap, globalSnap, usageSnap, usageCountSnap] = await Promise.all([
    loadAiPhotoImportCaps(db),
    db.collection(CONFIG_DOC_PATH.collection).doc(CONFIG_DOC_PATH.id).get(),
    db.collection(GLOBAL_COUNTERS_DOC.collection).doc(GLOBAL_COUNTERS_DOC.id).get(),
    db.collection(USAGE_COLLECTION).limit(USAGE_DOC_FETCH_LIMIT).get(),
    db.collection(USAGE_COLLECTION).count().get(),
  ]);

  const usageDocCount = usageCountSnap.data().count;
  const usageDocs = usageSnap.docs.map((doc) => ({ id: doc.id, data: doc.data() }));

  return buildAdminImportsReport({
    caps,
    configData: configSnap.exists ? configSnap.data() : null,
    globalData: globalSnap.exists ? globalSnap.data() : null,
    usageDocs,
    usageDocCount,
    usageFetchLimit: USAGE_DOC_FETCH_LIMIT,
    nowMs,
  });
}

module.exports = {
  getAdminImportsReportHandler,
};
