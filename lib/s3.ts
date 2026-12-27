import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Existing AWS credentials
const AWS_REGION = process.env.AWS_REGION!;
const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID!;

const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY!;

export const AWS_BUCKET_NAME = process.env.AWS_BUCKET_NAME!;

// Dedicated BOOTFETE storage prefix
export const BOOTFETE_S3_PREFIX = "BOOTFETE-2K27";

// AWS S3 client
export const s3Client = new S3Client({
  region: AWS_REGION,

  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
  },
});

// Generate BOOTFETE-specific S3 object key
export function generateBootfeteS3Key(
  roundNumber: 1 | 2 | 3,
  questionNumber: number,
  fileName: string,
): string {
  const extension = fileName.split(".").pop()?.toLowerCase();

  const safeExtension = extension?.replace(/[^a-z0-9]/g, "") || "bin";

  return `${BOOTFETE_S3_PREFIX}/round-${roundNumber}/Q${String(
    questionNumber,
  ).padStart(3, "0")}/${crypto.randomUUID()}.${safeExtension}`;
}

// Upload file to BOOTFETE folder
export async function uploadBootfeteFile(
  fileBuffer: Buffer,
  s3Key: string,
  contentType: string,
) {
  if (!s3Key.startsWith(`${BOOTFETE_S3_PREFIX}/`)) {
    throw new Error("Invalid BOOTFETE storage path");
  }

  const command = new PutObjectCommand({
    Bucket: AWS_BUCKET_NAME,
    Key: s3Key,
    Body: fileBuffer,
    ContentType: contentType,
  });

  await s3Client.send(command);

  return {
    s3Key,
    bucket: AWS_BUCKET_NAME,
  };
}

// Generate temporary image access URL
export async function getBootfeteFileUrl(s3Key: string): Promise<string> {
  if (!s3Key.startsWith(`${BOOTFETE_S3_PREFIX}/`)) {
    throw new Error("Invalid BOOTFETE storage path");
  }

  const command = new GetObjectCommand({
    Bucket: AWS_BUCKET_NAME,
    Key: s3Key,
  });

  return getSignedUrl(s3Client, command, {
    expiresIn: 3600,
  });
}

// Delete BOOTFETE image
export async function deleteBootfeteFile(s3Key: string): Promise<void> {
  if (!s3Key.startsWith(`${BOOTFETE_S3_PREFIX}/`)) {
    throw new Error("Invalid BOOTFETE storage path");
  }

  const command = new DeleteObjectCommand({
    Bucket: AWS_BUCKET_NAME,
    Key: s3Key,
  });

  await s3Client.send(command);
}
