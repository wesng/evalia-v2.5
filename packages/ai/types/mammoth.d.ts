declare module 'mammoth' {
  const mammoth: {
    extractRawText: (input: { buffer: ArrayBuffer | Buffer }) => Promise<{
      value: string;
    }>;
  };
  export default mammoth;
}
