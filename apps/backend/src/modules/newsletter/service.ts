import { MedusaService } from "@medusajs/framework/utils";
import Newsletter from "./models/newsletter";
import NewsletterDelivery from "./models/newsletter-delivery";
import Subscriber from "./models/subscriber";

class NewsletterModuleService extends MedusaService({
  Newsletter,
  NewsletterDelivery,
  Subscriber,
}) {}

export default NewsletterModuleService;
