import mongoose from "mongoose";

// Runs `work(session)` as ONE all-or-nothing database transaction: either every change
// made inside it is saved, or none is (for example when an error is thrown).
//
// MongoDB retries the whole function automatically when another request changed the
// same documents at the same time, so `work` must only touch the database through
// `session` and must not have other side effects.
//
//   await runInTransaction(async (session) => {
//     await Job.updateOne(filter, update, { session });
//     await Application.create([data], { session });
//   });
export const runInTransaction = (work) => mongoose.connection.transaction(work);
