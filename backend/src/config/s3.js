const { S3Client } = require("@aws-sdk/client-s3");

// Source bucket: Mumbai
const sourceS3 = new S3Client({
  region: "ap-south-1"
});

// Destination bucket: US East
const destinationS3 = new S3Client({
  region: "ap-southeast-1"
});

module.exports = {
  sourceS3,
  destinationS3
};
