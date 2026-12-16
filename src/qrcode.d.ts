declare module "qrcode" {
  interface QrCode {
    toDataURL(text: string, options?: { margin?: number; width?: number }): Promise<string>;
  }

  const qrcode: QrCode;
  export default qrcode;
}
