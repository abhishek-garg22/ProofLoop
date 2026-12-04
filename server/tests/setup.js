// This file MUST be the first import in every test file.
// It switches the app into test mode before any config is loaded, so the app
// uses MONGO_URI_TEST (the "_test" database) and never your real data.
process.env.NODE_ENV = "test";
