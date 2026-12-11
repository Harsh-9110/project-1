import 'dotenv/config';
import {createApp} from './app';
createApp().listen(Number(process.env.PORT ?? 8000));
