require('dotenv').config();
const mongoose=require('mongoose');
const Invoice=require('./src/models/Invoice');
(async()=>{
  await mongoose.connect(process.env.MONGODB_URI);
  const total=await Invoice.countDocuments({});
  const overrides=await Invoice.countDocuments({ paidOverride: { $ne: null } });
  const years=await Invoice.aggregate([{ $group:{_id:'$year',n:{$sum:1}} },{ $sort:{_id:1} }]);
  const batches=await Invoice.aggregate([{ $group:{_id:'$uploadBatch',n:{$sum:1}} }]);
  const withPay=await Invoice.countDocuments({ paymentDate: { $nin:['',null] } });
  console.log('DB total',total,'paidOverride set',overrides,'withPaymentDate',withPay);
  console.log('years',JSON.stringify(years));
  console.log('batches',JSON.stringify(batches));
  await mongoose.disconnect();
})().catch(e=>{console.error(e);process.exit(1);});
