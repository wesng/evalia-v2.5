'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Input } from '@repo/design-system/components/ui/input';
import { Label } from '@repo/design-system/components/ui/label';
import { useState } from 'react';

export default function TrustUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      setFile(files[0]);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      alert('Please select a file to upload.');
      return;
    }

    setIsLoading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/trust-scan', {
        method: 'POST',
        body: formData,
      });

      // Gracefully handle both JSON and non-JSON responses
      const isJson = response.headers.get('content-type')?.includes('application/json');
      
      if (isJson) {
        const result = await response.json();
        if (response.ok) {
          const reportUrl = encodeURIComponent(result.reportUrl);
          window.location.href = `/trust-report/${result.reportId}?url=${reportUrl}`;
        } else {
          // This is a structured JSON error from our API
          alert(`Upload failed: ${result.error || 'Unknown API error'}`);
        }
      } else {
        // This is likely an unexpected server error (e.g., HTML error page)
        const errorText = await response.text();
        console.error('An unexpected, non-JSON response was received from the server:', errorText);
        alert('Upload failed: The server returned an unexpected error. Please check the browser console for more details.');
      }
    } catch (error) {
      console.error('A network or client-side error occurred during file upload:', error);
      alert('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex justify-center items-center h-full p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>Vendor Document Upload</CardTitle>
          <CardDescription>
            Upload a vendor's security, compliance, or pricing documents to generate a Trust Score.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid w-full max-w-sm items-center gap-1.5">
              <Label htmlFor="document">Vendor Document</Label>
              <Input id="document" type="file" onChange={handleFileChange} />
            </div>
            {!file && (
              <p className="text-sm text-muted-foreground">
                Please select a file to enable the scan button.
              </p>
            )}
            <Button type="submit" disabled={isLoading || !file} className="w-full">
              {isLoading ? 'Scanning...' : 'Upload and Scan'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
} 