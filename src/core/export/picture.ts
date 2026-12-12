import { exportFileName } from "./segments";

// Export frame N as JPG: one picture, as the video shows it (inside the safe zone, full size, with
// its objects, drawing and the overlays showing then), as a JPEG named after the animation and the
// picture's number: "Dino walk, frame 3.jpg".
export const PICTURE_QUALITY = 0.92;
export const pictureFileName = (name: string, number: number): string => exportFileName(`${name.trim() || "animation"}, frame ${number}`, "jpg");
