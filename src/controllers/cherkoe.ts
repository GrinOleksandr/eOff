import express, { Request, Response, Router } from 'express';
import { cherkoeService } from '../services/cherkoe/cherkoe';
import axios from 'axios';
import { getDtekData } from '../services/cherkoe/parse-kyiv-obl';
import { fetchWithUkrProxy, withErrorAlert } from '../common/utils';
import { scrapeVOE } from '../services/cherkoe/parse-vinnytsya';
import { getParseLog } from '../common/parse-log';

export class CherkoeController {
  router: Router = express.Router();

  constructor() {
    this.router.get('/', this.healthCheck);
    this.router.get('/cherkoe', withErrorAlert('GET /cherkoe', this.getSchedule));
    this.router.get('/cherkoe/message', withErrorAlert('GET /cherkoe/message', this.getMessage));
    this.router.get('/cherkoe/log', (req, res) => res.send(getParseLog()));
    this.router.get('/get-html', this.getHtml);
    this.router.get('/voe', withErrorAlert('GET /voe', this.getVoeData));
  }

  async healthCheck(req: Request, res: Response) {
    res.send({ status: 'ok' });
  }

  // @ts-ignore
  async getHtml(req: Request, res: Response) {
    const url = req.query.url as string;
    const useProxy = (!!req.query.useProxy || false) as boolean;
    if (!url) {
      return res.status(400).send({ error: 'URL query parameter is required' });
    }

    try {
      console.log('scv_url', url);
      const response = useProxy
        ? await fetchWithUkrProxy(url)
        : await axios.get(url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; CustomFetcher/1.0)', // Optional: Mimic a browser to avoid blocks
            },
            timeout: 60000,
          });
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.send(response.data); // Sends the raw HTML content
    } catch (error) {
      console.error('Error fetching HTML:', error);
      res.status(500).send({ error: 'Failed to fetch HTML content' });
    }
  }

  async getSchedule(req: Request, res: Response) {
    res.send(await cherkoeService.getSchedule());
  }

  async getMessage(req: Request, res: Response) {
    console.log(req.query);
    res.send(
      await cherkoeService.getMessage(
        req.query?.type?.toString() || 'new',
        req.query.queue?.toString() || '1',
        req.query?.day?.toString() || 'today'
      )
    );
  }

  async getVoeData(req: Request, res: Response) {
    res.send(await scrapeVOE());
  }
}

export const cherkoeController = new CherkoeController();
