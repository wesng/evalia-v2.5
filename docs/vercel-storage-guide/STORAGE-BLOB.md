# Server Upload

## In this guide, you'll learn how to do the following:

- Use the Vercel dashboard to create a Blob store connected to a project
- Upload a file using the Blob SDK from the server

> Vercel has a 4.5 MB request body size limit on Vercel Functions. If you need to upload larger files, use client uploads.

## Prerequisites

Vercel Blob works with any frontend framework. First, install the package:

```bash
pnpm i @vercel/blob
```

## Create a Blob store

1. Navigate to the Project you'd like to add the blob store to.
2. Select the **Storage** tab, then select the **Connect Database** button.
3. Under the **Create New** tab, select **Blob** and then the **Continue** button.
4. Use the name "Images" and select **Create a new Blob store**.
5. Select the environments where you would like the read-write token to be included.
6. Optionally, update the prefix of the Environment Variable in Advanced Options.

Once created, you are taken to the Vercel Blob store page.

## Prepare your local project

Since you created the Blob store in a project, we automatically created and added the following Environment Variable:

```
BLOB_READ_WRITE_TOKEN
```

To use this Environment Variable locally:

```bash
vercel env pull
```

> Server uploads are fine as long as you do not need to upload files larger than 4.5 MB on Vercel. For larger files, use client uploads.

## Upload a file using Server Actions

### `app/components/form.tsx`

```tsx
import { put } from '@vercel/blob';
import { revalidatePath } from 'next/cache';

export async function Form() {
  async function uploadImage(formData: FormData) {
    'use server';
    const imageFile = formData.get('image') as File;
    const blob = await put(imageFile.name, imageFile, {
      access: 'public',
      addRandomSuffix: true,
    });
    revalidatePath('/');
    return blob;
  }

  return (
    <form action={uploadImage}>
      <label htmlFor="image">Image</label>
      <input
        type="file"
        id="image"
        name="image"
        accept="image/jpeg, image/png, image/webp"
        required
      />
      <button>Upload</button>
    </form>
  );
}
```

### `next.config.js`

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      new URL('https://my-store-id.public.blob.vercel-storage.com/**'),
    ],
  },
};

module.exports = nextConfig;
```

## `app/components/images.tsx`

```tsx
import { list } from '@vercel/blob';
import Image from 'next/image';

export async function Images() {
  const { blobs } = await list();

  return (
    <section>
      {blobs.map((image, i) => (
        <Image
          priority={i < 2}
          key={image.pathname}
          src={image.url}
          alt="My Image"
          width={200}
          height={200}
        />
      ))}
    </section>
  );
}
```

## Upload a file using a server upload page and route

### Create a server upload page

`src/app/avatar/upload/page.tsx`

```tsx
'use client';

import type { PutBlobResult } from '@vercel/blob';
import { useState, useRef } from 'react';

export default function AvatarUploadPage() {
  const inputFileRef = useRef<HTMLInputElement>(null);
  const [blob, setBlob] = useState<PutBlobResult | null>(null);
  return (
    <>
      <h1>Upload Your Avatar</h1>

      <form
        onSubmit={async (event) => {
          event.preventDefault();

          if (!inputFileRef.current?.files) {
            throw new Error('No file selected');
          }

          const file = inputFileRef.current.files[0];

          const response = await fetch(
            `/api/avatar/upload?filename=${file.name}`,
            {
              method: 'POST',
              body: file,
            }
          );

          const newBlob = (await response.json()) as PutBlobResult;

          setBlob(newBlob);
        }}
      >
        <input
          name="file"
          ref={inputFileRef}
          type="file"
          accept="image/jpeg, image/png, image/webp"
          required
        />
        <button type="submit">Upload</button>
      </form>
      {blob && (
        <div>
          Blob url: <a href={blob.url}>{blob.url}</a>
        </div>
      )}
    </>
  );
}
```

### Create a server upload route

`src/app/api/avatar/upload/route.ts`

```ts
import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';

export async function POST(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const filename = searchParams.get('filename');

  const blob = await put(filename, request.body, {
    access: 'public',
    addRandomSuffix: true,
  });

  return NextResponse.json(blob);
}
```

## Testing your page

Run your application locally and visit `/avatar/upload` to upload the file to your store. The browser will display the unique URL created for the file.

> When your local website is served on `http://localhost:3000`, the `onUploadCompleted` step won't succeed as Vercel Blob cannot contact your localhost. Use a tunneling service like `ngrok` for full development flow locally.

## Review the Blob object metadata

1. Go to the Vercel Project where you created the store.
2. Select the **Storage** tab and select your new store.
3. Paste the blob object URL into the **Blob URL** input box and select **Lookup**.
4. Metadata shown: file name, path, size, uploaded date, content type, HTTP headers.
5. Option to **download** and **delete** the file is available.

## Next steps

- Learn how to use the methods available with the `@vercel/blob` package.
"""

# Client Uploads

## In this guide, you'll learn how to do the following:

- Use the Vercel dashboard to create a Blob store connected to a project
- Upload a file using the Blob SDK from a browser

## Prerequisites

Vercel Blob works with any frontend framework. First, install the package:

```bash
pnpm i @vercel/blob
```

### Create a Blob store

1. Navigate to the Project you'd like to add the blob store to.
2. Select the **Storage** tab, then select the **Connect Database** button.
3. Under the **Create New** tab, select **Blob** and then the **Continue** button.
4. Use the name "Images" and select **Create a new Blob store**.
5. Select the environments where you would like the read-write token to be included.
6. Optionally, update the prefix of the Environment Variable in Advanced Options.

Once created, you are taken to the Vercel Blob store page.

## Prepare your local project

An environment variable will be added to your project:

```
BLOB_READ_WRITE_TOKEN
```

To pull it locally:

```bash
vercel env pull
```

> When you need to upload files larger than 4.5 MB, use client uploads. The file is sent directly from the browser to Vercel Blob. A token exchange between your server and Vercel Blob secures the upload.

## Create a client upload page

`src/app/avatar/upload/page.tsx`

```tsx
'use client';

import { type PutBlobResult } from '@vercel/blob';
import { upload } from '@vercel/blob/client';
import { useState, useRef } from 'react';

export default function AvatarUploadPage() {
  const inputFileRef = useRef<HTMLInputElement>(null);
  const [blob, setBlob] = useState<PutBlobResult | null>(null);
  return (
    <>
      <h1>Upload Your Avatar</h1>

      <form
        onSubmit={async (event) => {
          event.preventDefault();

          if (!inputFileRef.current?.files) {
            throw new Error('No file selected');
          }

          const file = inputFileRef.current.files[0];

          const newBlob = await upload(file.name, file, {
            access: 'public',
            handleUploadUrl: '/api/avatar/upload',
          });

          setBlob(newBlob);
        }}
      >
        <input name="file" ref={inputFileRef} type="file" required />
        <button type="submit">Upload</button>
      </form>
      {blob && (
        <div>
          Blob url: <a href={blob.url}>{blob.url}</a>
        </div>
      )}
    </>
  );
}
```

## Create a client upload route

`src/app/api/avatar/upload/route.ts`

```ts
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        // ⚠️ Authenticate and authorize users before generating the token
        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({}),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        // ⚠️ This won't work on localhost – use ngrok or similar
        console.log('blob upload completed', blob, tokenPayload);
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}
```

> When running locally at `http://localhost:3000`, `onUploadCompleted` won’t work. Use `ngrok` or similar for full testing.

## Testing your page

Run your app locally and visit `/avatar/upload`. The browser will display the unique URL created for the file.

## Review the Blob object metadata

1. Go to the Vercel Project where you created the store.
2. Select the **Storage** tab and your new store.
3. Paste the blob URL into the **Blob URL** input and select **Lookup**.
4. Metadata displayed: file name, path, size, uploaded date, content type, and headers.
5. You can **download** and **delete** the file from this page.

## Next steps

- Learn how to use the methods available with the `@vercel/blob` package

### References

- [SDK Guide](https://vercel.com/docs/vercel-blob/using-blob-sdk)
- [Pricing Guide](https://vercel.com/docs/vercel-blob/usage-and-pricing)
- [Blob Security](https://vercel.com/docs/vercel-blob/security)
- [Examples](https://vercel.com/docs/vercel-blob/examples)
"""