import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";

const globalForS3 = globalThis as unknown as {
  s3Client: S3Client | undefined;
};

function createS3Client(): S3Client {
  const endpoint = env.AWS_ENDPOINT_URL_S3 || undefined;
  const region = env.AWS_REGION || "us-east-2";
  const accessKeyId = env.AWS_ACCESS_KEY_ID || "";
  const secretAccessKey = env.AWS_SECRET_ACCESS_KEY || "";

  return new S3Client({
    region,
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true, // Supports local MinIO and custom S3-compatible endpoints
  });
}

export const s3 = globalForS3.s3Client ?? createS3Client();

if (process.env.NODE_ENV !== "production") {
  globalForS3.s3Client = s3;
}

export async function putObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string
) {
  const command = new PutObjectCommand({
    Bucket: env.AWS_S3_BUCKET_NAME,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  return s3.send(command);
}

export async function getPresignedDownloadUrl(
  key: string,
  filename?: string,
  expiresIn = 60
): Promise<string> {
  const contentDisposition = filename
    ? `attachment; filename="${encodeURIComponent(filename)}"`
    : undefined;

  const command = new GetObjectCommand({
    Bucket: env.AWS_S3_BUCKET_NAME,
    Key: key,
    ResponseContentDisposition: contentDisposition,
  });

  return getSignedUrl(s3, command, { expiresIn });
}

export async function getObject(key: string): Promise<Buffer> {
  const command = new GetObjectCommand({
    Bucket: env.AWS_S3_BUCKET_NAME,
    Key: key,
  });

  const res = await s3.send(command);
  const stream = res.Body as any;
  if (!stream) {
    throw new Error(`Failed to retrieve object with key ${key} from storage`);
  }
  const bytes = await stream.transformToByteArray();
  return Buffer.from(bytes);
}

export async function deleteObject(key: string) {
  const command = new DeleteObjectCommand({
    Bucket: env.AWS_S3_BUCKET_NAME,
    Key: key,
  });

  return s3.send(command);
}

