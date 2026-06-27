import express from 'express';
import path from 'path';

const router = express.Router();

const DATA_PATH = path.resolve(
  'src/data/flyzones.json'
);

router.get('/', (req, res) => {
  res.sendFile(DATA_PATH);
});

export default router;
