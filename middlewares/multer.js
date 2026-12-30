import multer from 'multer';

const multerUpload = multer({
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
    },
});

const singleAvatarUpload = multerUpload.single('avatar');
const attachmentMulter = multerUpload.array('files', 5); // Allow up to 5 files

export { singleAvatarUpload, attachmentMulter };