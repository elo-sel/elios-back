import { bucket } from '../config/firebase.js';
import { cloudinary } from '../config/cloudinary.js';
import { IMedia } from '../models/Order.js';

export class MediaService {
    async uploadEvidencia(file: Express.Multer.File, tenantId: string): Promise<IMedia[]> {
        const nomeArquivo = `${tenantId}/chamados/${Date.now()}-${file.originalname}`;
        const mídias: IMedia[] = [];

        try {
            // Tenta o Firebase primeiro (Padrão)
            const firebaseFile = bucket.file(nomeArquivo);
            await firebaseFile.save(file.buffer, {
                metadata: { contentType: file.mimetype },
                public: true
            });
            const firebaseUrl = `https://storage.googleapis.com/${bucket.name}/${nomeArquivo}`;
            mídias.push({ provider: 'firebase', url: firebaseUrl });
        } catch (firebaseError: any) {
            console.error('Falha ao fazer upload no Firebase Storage (Bucket Padrão). Acionando redundância (Cloudinary)...', firebaseError.message);
            
            try {
                // Se o Firebase falhar (ex: Bucket inexistente), usa o Cloudinary
                const cloudinaryUrl = await this.uploadToCloudinaryFallback(file.buffer, nomeArquivo);
                mídias.push({ provider: 'cloudinary', url: cloudinaryUrl });
            } catch (cloudinaryError: any) {
                console.error('Falha total: Upload no Cloudinary também falhou.', cloudinaryError.message);
                throw new Error('Falha no upload da imagem em ambos os servidores de armazenamento.');
            }
        }

        return mídias;
    }

    private uploadToCloudinaryFallback(buffer: Buffer, publicId: string): Promise<string> {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    public_id: publicId.replace(/\.[^/.]+$/, ""),
                    folder: 'maintenasaas_evidencias',
                    resource_type: 'auto'
                },
                (error, result) => {
                    if (error) return reject(error);
                    if (result) return resolve(result.secure_url);
                    reject(new Error('Falha no upload do Cloudinary'));
                }
            );
            uploadStream.end(buffer);
        });
    }
}