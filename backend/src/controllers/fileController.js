
const {
  PutObjectCommand,
  ListObjectsV2Command,
  GetObjectCommand,
  HeadObjectCommand
} = require("@aws-sdk/client-s3");

const {
  getSignedUrl
} = require("@aws-sdk/s3-request-presigner");

const { randomUUID } = require("crypto");

const {
  sourceS3,
  destinationS3
} = require("../config/s3");

const SOURCE_BUCKET = process.env.SOURCE_BUCKET;
const DESTINATION_BUCKET = process.env.DESTINATION_BUCKET;


// 1. Upload file to Mumbai S3
exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select a file"
      });
    }

    const file = req.file;

    // Generate unique object key
    const key = `${randomUUID()}-${file.originalname}`;

    const command = new PutObjectCommand({
      Bucket: SOURCE_BUCKET,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype
    });

    await sourceS3.send(command);

    return res.status(201).json({
      message: "File uploaded successfully",
      key,
      originalName: file.originalname
    });

  } catch (error) {
    console.error("Upload error:", error);

    return res.status(500).json({
      message: "File upload failed"
    });
  }
};


// 2. List files from Mumbai S3
exports.listFiles = async (req, res) => {
  try {
    const command = new ListObjectsV2Command({
      Bucket: SOURCE_BUCKET
    });

    const result = await sourceS3.send(command);

    const files = await Promise.all(
      (result.Contents || []).map(async (object) => {

        let replicationStatus = "UNKNOWN";

        try {
          const head = await sourceS3.send(
            new HeadObjectCommand({
              Bucket: SOURCE_BUCKET,
              Key: object.Key
            })
          );

          replicationStatus =
            head.ReplicationStatus || "PENDING_OR_NOT_AVAILABLE";

        } catch (error) {
          console.error(
            "Could not check replication:",
            object.Key,
            error.message
          );
        }

        return {
          key: object.Key,
          size: object.Size,
          lastModified: object.LastModified,
          replicationStatus
        };
      })
    );

    return res.json(files);

  } catch (error) {
    console.error("List error:", error);

    return res.status(500).json({
      message: "Could not retrieve files"
    });
  }
};


// 3. Generate temporary URL to view file
exports.viewFile = async (req, res) => {
  try {
    const { key } = req.query;

    if (!key || key.length > 1024) {
      return res.status(400).json({
        message: "Invalid file key"
      });
    }

    // Check whether object exists in Mumbai
    await sourceS3.send(
      new HeadObjectCommand({
        Bucket: SOURCE_BUCKET,
        Key: key
      })
    );

    const command = new GetObjectCommand({
      Bucket: SOURCE_BUCKET,
      Key: key
    });

    const url = await getSignedUrl(
      sourceS3,
      command,
      {
        expiresIn: 300
      }
    );

    return res.json({
      url,
      expiresIn: 300
    });

  } catch (error) {
    console.error("View error:", error);

    return res.status(404).json({
      message: "File not found or access denied"
    });
  }
};


// 4. Check replication status
exports.getReplicationStatus = async (req, res) => {
  try {
    const { key } = req.query;

    if (!key || key.length > 1024) {
      return res.status(400).json({
        message: "Invalid file key"
      });
    }

    // Check source bucket in Mumbai
    const sourceResult = await sourceS3.send(
      new HeadObjectCommand({
        Bucket: SOURCE_BUCKET,
        Key: key
      })
    );

    // Check destination bucket in US East
    let destinationResult = null;

    try {
      destinationResult = await destinationS3.send(
        new HeadObjectCommand({
          Bucket: DESTINATION_BUCKET,
          Key: key
        })
      );
    } catch (error) {
      if (error.name !== "NotFound" &&
          error.$metadata?.httpStatusCode !== 404) {
        throw error;
      }
    }

    return res.json({
      key,

      sourceStatus:
        sourceResult.ReplicationStatus ||
        "PENDING_OR_NOT_AVAILABLE",

      destinationExists: !!destinationResult,

      destinationStatus:
        destinationResult?.ReplicationStatus || null
    });

  } catch (error) {
    console.error("Status error:", error);

    return res.status(500).json({
      message: "Could not check replication status"
    });
  }
};
