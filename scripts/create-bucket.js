require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

async function createBucket() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials in .env");
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const bucketName = 'commercex-assets';

  console.log(`Checking if bucket '${bucketName}' exists...`);
  
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    console.error("Error listing buckets:", listError);
    process.exit(1);
  }

  const exists = buckets.some(b => b.name === bucketName);
  
  if (exists) {
    console.log(`Bucket '${bucketName}' already exists. Updating it to be public...`);
    const { error: updateError } = await supabase.storage.updateBucket(bucketName, {
      public: true
    });
    if (updateError) {
      console.error("Error updating bucket:", updateError);
    } else {
      console.log("Bucket updated successfully!");
    }
  } else {
    console.log(`Creating bucket '${bucketName}'...`);
    const { data, error } = await supabase.storage.createBucket(bucketName, {
      public: true
    });
    
    if (error) {
      console.error("Failed to create bucket:", error);
    } else {
      console.log("Bucket created successfully!");
    }
  }
}

createBucket();
