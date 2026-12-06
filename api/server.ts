import express from 'express';
import multer from 'multer';

// Global error handling to prevent crashes from background tasks or port conflicts
process.on('uncaughtException', (err: any) => {
  if (err.message?.includes('EADDRINUSE') && (err.message?.includes('24678') || err.message?.includes('3000'))) {
    console.warn(`Handled expected port conflict: ${err.message}`);
    return;
  }
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

console.log('Server script starting...');
import { neon } from '@neondatabase/serverless';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import path from 'path';
import { createServer } from 'http';
import { Server } from 'socket.io';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) {
  console.warn('[SECURITY] JWT_SECRET not set in environment; generated ephemeral in-memory secret.');
}
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const APP_URL = process.env.APP_URL || process.env.VITE_APP_URL;

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) : null;
const STAFF_ROLES = ['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff'];

export const REAL_PRODUCTS: Record<string, any[]> = {
  "Signature Coffee": [
    {
      "name": "Zenith Gold Espresso",
      "price": 6000.00,
      "original_price": 8000.00,
      "discount_percentage": 25,
      "description": "Our signature blend with notes of dark chocolate and toasted hazelnut.",
      "image": "https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Single Shot", "Double Shot", "Triple Shot"],
        "bean": ["House Blend", "Ethopian Single Origin", "Decaf"]
      },
      "optionPriceModifiers": {
        "size": {
          "Double Shot": 3000.00,
          "Triple Shot": 5000.00
        },
        "bean": {
          "Ethopian Single Origin": 2000.00
        }
      }
    },
    {
      "name": "Velvet Oat Latte",
      "price": 9000.00,
      "description": "Smooth espresso paired with creamy oat milk and a hint of Madagascar vanilla.",
      "image": "https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Regular", "Large"],
        "sweetness": ["None", "Less Sugar", "Normal", "Extra Sweet"]
      },
      "optionPriceModifiers": {
        "size": {
          "Large": 3000.00
        }
      }
    },
    {
      "name": "Midnight Cold Brew",
      "price": 8000.00,
      "original_price": 10000.00,
      "discount_percentage": 20,
      "description": "18-hour slow-steeped cold brew for a bold, low-acid finish.",
      "image": "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz", "24oz"],
        "topping": ["None", "Sweet Cream Cold Foam", "Salted Caramel Foam"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 2000.00,
          "24oz": 4000.00
        },
        "topping": {
          "Sweet Cream Cold Foam": 2500.00,
          "Salted Caramel Foam": 3000.00
        }
      }
    }
  ],
  "Artisanal Tea": [
    {
      "name": "Ceremonial Matcha Latte",
      "price": 10000.00,
      "description": "Premium grade Uji matcha whisked to perfection with your choice of milk.",
      "image": "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Regular", "Large"],
        "milk": ["Whole Milk", "Oat Milk", "Almond Milk", "Soy Milk"]
      },
      "optionPriceModifiers": {
        "size": {
          "Large": 3000.00
        },
        "milk": {
          "Oat Milk": 1500.00,
          "Almond Milk": 1500.00
        }
      }
    },
    {
      "name": "Imperial Earl Grey",
      "price": 7000.00,
      "description": "Fine black tea infused with cold-pressed bergamot oil.",
      "image": "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Pot for One", "Pot for Two"],
        "honey": ["None", "Wildflower Honey", "Manuka Honey"]
      },
      "optionPriceModifiers": {
        "size": {
          "Pot for Two": 5000.00
        },
        "honey": {
          "Manuka Honey": 4000.00
        }
      }
    }
  ],
  "Gourmet Pastries": [
    {
      "name": "Honeycomb Croissant",
      "price": 8000.00,
      "original_price": 10000.00,
      "discount_percentage": 20,
      "description": "Flaky, buttery layers filled with house-made honeycomb toffee.",
      "image": "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=800",
      "options": {
        "warming": ["Room Temp", "Warmed"]
      }
    },
    {
      "name": "Dark Chocolate Sea Salt Muffin",
      "price": 6500.00,
      "description": "Rich Belgian chocolate muffin topped with Maldon sea salt flakes.",
      "image": "https://images.unsplash.com/photo-1525124568695-c4c6cd3ea847?auto=format&fit=crop&q=80&w=800",
      "options": {
        "pack": ["Single", "Box of 4", "Box of 12"]
      },
      "optionPriceModifiers": {
        "pack": {
          "Box of 4": 20000.00,
          "Box of 12": 55000.00
        }
      }
    },
    {
      "name": "Pistachio Baklava Tart",
      "price": 9000.00,
      "description": "A fusion of traditional baklava flavors in a delicate shortcrust tart.",
      "image": "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Breakfast Platters": [
    {
      "name": "Classic English Breakfast",
      "price": 35000.00,
      "description": "Two eggs, bacon, sausage, baked beans, grilled tomato, and toast.",
      "image": "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&q=80&w=800",
      "options": {
        "eggs": ["Fried", "Scrambled", "Poached"],
        "extra": ["None", "Extra Bacon", "Extra Sausage", "Black Pudding"]
      },
      "optionPriceModifiers": {
        "extra": {
          "Extra Bacon": 6000.00,
          "Extra Sausage": 6000.00,
          "Black Pudding": 8000.00
        }
      }
    },
    {
      "name": "Avocado Toast Special",
      "price": 28000.00,
      "description": "Smashed avocado on sourdough with chili flakes and lemon.",
      "image": "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&q=80&w=800",
      "options": {
        "topping": ["None", "Poached Egg", "Smoked Salmon", "Feta Cheese"]
      },
      "optionPriceModifiers": {
        "topping": {
          "Poached Egg": 4000.00,
          "Smoked Salmon": 12000.00,
          "Feta Cheese": 3000.00
        }
      }
    },
    {
      "name": "Pancake Stack",
      "price": 25000.00,
      "description": "Fluffy buttermilk pancakes served with maple syrup.",
      "image": "https://images.unsplash.com/photo-1528448443353-8326690f055a?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["3 Stack", "5 Stack", "7 Stack"],
        "topping": ["Maple Syrup", "Nutella", "Fresh Berries"]
      },
      "optionPriceModifiers": {
        "size": {
          "5 Stack": 8000.00,
          "7 Stack": 15000.00
        },
        "topping": {
          "Nutella": 4000.00,
          "Fresh Berries": 6000.00
        }
      }
    },
    {
      "name": "Belgian Waffle Delight",
      "price": 26000.00,
      "description": "Crispy Belgian waffles with whipped cream.",
      "image": "https://images.unsplash.com/photo-1562376552-0d160a2f238d?auto=format&fit=crop&q=80&w=800",
      "options": {
        "topping": ["Whipped Cream", "Ice Cream", "Fruit Mix"]
      },
      "optionPriceModifiers": {
        "topping": {
          "Ice Cream": 6000.00,
          "Fruit Mix": 6000.00
        }
      }
    },
    {
      "name": "Eggs Benedict",
      "price": 38000.00,
      "description": "Poached eggs on English muffins with hollandaise sauce.",
      "image": "https://images.unsplash.com/photo-1600335814564-21797ac797d1?auto=format&fit=crop&q=80&w=800",
      "options": {
        "protein": ["Ham", "Spinach", "Salmon"]
      },
      "optionPriceModifiers": {
        "protein": {
          "Spinach": 3000.00,
          "Salmon": 10000.00
        }
      }
    },
    {
      "name": "Omelette Your Way",
      "price": 30000.00,
      "description": "Three-egg omelette with your choice of fillings.",
      "image": "https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&q=80&w=800",
      "options": {
        "filling": ["Cheese", "Mushrooms", "Ham", "Peppers"]
      },
      "optionPriceModifiers": {
        "filling": {
          "Mushrooms": 3000.00,
          "Ham": 6000.00,
          "Peppers": 3000.00
        }
      }
    },
    {
      "name": "French Toast Brioche",
      "price": 28000.00,
      "description": "Thick-cut brioche soaked in cinnamon custard.",
      "image": "https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&q=80&w=800",
      "options": {
        "topping": ["Maple Syrup", "Nutella", "Bacon"]
      },
      "optionPriceModifiers": {
        "topping": {
          "Nutella": 4000.00,
          "Bacon": 8000.00
        }
      }
    },
    {
      "name": "Breakfast Burrito",
      "price": 32000.00,
      "description": "Scrambled eggs, black beans, cheese, and salsa in a flour tortilla.",
      "image": "https://images.unsplash.com/photo-1564758564527-b97d79cb27c1?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Regular", "Large"],
        "extra": ["None", "Guacamole", "Sour Cream"]
      },
      "optionPriceModifiers": {
        "size": {
          "Large": 6000.00
        },
        "extra": {
          "Guacamole": 4500.00,
          "Sour Cream": 2000.00
        }
      }
    },
    {
      "name": "Smoked Salmon Bagel",
      "price": 36000.00,
      "description": "Toasted bagel with cream cheese, capers, and smoked salmon.",
      "image": "https://images.unsplash.com/photo-1518562180175-34a163b1a9a6?auto=format&fit=crop&q=80&w=800",
      "options": {
        "bagel": ["Plain Bagel", "Everything Bagel", "Sesame Bagel"]
      },
      "optionPriceModifiers": {
        "bagel": {
          "Everything Bagel": 1500.00,
          "Sesame Bagel": 1500.00
        }
      }
    },
    {
      "name": "Fruit & Yogurt Parfait",
      "price": 22000.00,
      "description": "Greek yogurt with granola and seasonal fruits.",
      "image": "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Small", "Large"]
      },
      "optionPriceModifiers": {
        "size": {
          "Large": 6000.00
        }
      }
    },
    {
      "name": "Steak and Eggs",
      "price": 65000.00,
      "description": "Grilled steak served with two eggs and hash browns.",
      "image": "https://images.unsplash.com/photo-1546833998-877b37c2e5c6?auto=format&fit=crop&q=80&w=800",
      "options": {
        "steak_size": ["6oz", "10oz"],
        "doneness": ["Rare", "Medium Rare", "Medium", "Well Done"]
      },
      "optionPriceModifiers": {
        "steak_size": {
          "10oz": 20000.00
        }
      }
    },
    {
      "name": "Veggie Breakfast Skillet",
      "price": 30000.00,
      "description": "Roasted potatoes with seasonal vegetables and eggs.",
      "image": "https://images.unsplash.com/photo-1550338300-f9a475b50ba2?auto=format&fit=crop&q=80&w=800",
      "options": {
        "protein": ["Eggs", "Tofu Scramble"],
        "extra": ["None", "Extra Veggies", "Avocado"]
      },
      "optionPriceModifiers": {
        "protein": {
          "Tofu Scramble": 3000.00
        },
        "extra": {
          "Extra Veggies": 4500.00,
          "Avocado": 6000.00
        }
      }
    }
  ],
  "Fresh Juices & Smoothies": [
    {
      "name": "Green Detox Juice",
      "price": 15000.00,
      "description": "Kale, spinach, cucumber, apple, and lemon.",
      "image": "https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"],
        "boost": ["None", "Ginger Shot", "Spirulina"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        },
        "boost": {
          "Ginger Shot": 3000.00,
          "Spirulina": 4500.00
        }
      }
    },
    {
      "name": "Tropical Sunrise Smoothie",
      "price": 16000.00,
      "description": "Mango, pineapple, orange, and coconut milk.",
      "image": "https://images.unsplash.com/photo-1525385133336-24416724002d?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"],
        "protein": ["None", "Whey Protein", "Plant Protein"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        },
        "protein": {
          "Whey Protein": 6000.00,
          "Plant Protein": 6000.00
        }
      }
    },
    {
      "name": "Berry Blast Smoothie",
      "price": 16000.00,
      "description": "Mixed berries, banana, and almond milk.",
      "image": "https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"],
        "sweetener": ["None", "Honey", "Agave"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        },
        "sweetener": {
          "Honey": 1500.00,
          "Agave": 1500.00
        }
      }
    },
    {
      "name": "Ginger Zinger Juice",
      "price": 14000.00,
      "description": "Carrot, apple, and a heavy kick of ginger.",
      "image": "https://images.unsplash.com/photo-1595981267035-7b04ca84a82d?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        }
      }
    },
    {
      "name": "Protein Power Shake",
      "price": 18000.00,
      "description": "Chocolate protein, banana, peanut butter, and milk.",
      "image": "https://images.unsplash.com/photo-1593085512500-5d55148d6f0d?auto=format&fit=crop&q=80&w=800",
      "options": {
        "milk": ["Whole Milk", "Oat Milk", "Almond Milk"],
        "extra": ["None", "Creatine", "L-Glutamine"]
      },
      "optionPriceModifiers": {
        "milk": {
          "Oat Milk": 1500.00,
          "Almond Milk": 1500.00
        },
        "extra": {
          "Creatine": 4500.00,
          "L-Glutamine": 4500.00
        }
      }
    },
    {
      "name": "Watermelon Refresher",
      "price": 12000.00,
      "description": "Fresh watermelon juice with a hint of mint.",
      "image": "https://images.unsplash.com/photo-1563227812-0ea4c22e6cc8?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz", "24oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 3000.00,
          "24oz": 6000.00
        }
      }
    },
    {
      "name": "Carrot & Orange Vitality",
      "price": 14000.00,
      "description": "Freshly squeezed carrot and orange juice.",
      "image": "https://images.unsplash.com/photo-1613478223719-2ab802602422?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        }
      }
    },
    {
      "name": "Peanut Butter Banana Smoothie",
      "price": 17000.00,
      "description": "Creamy blend of PB, banana, and honey.",
      "image": "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&q=80&w=800",
      "options": {
        "extra": ["None", "Chia Seeds", "Flax Seeds"]
      },
      "optionPriceModifiers": {
        "extra": {
          "Chia Seeds": 2250.00,
          "Flax Seeds": 2250.00
        }
      }
    },
    {
      "name": "Kale & Apple Cleanse",
      "price": 15000.00,
      "description": "Refreshing green juice with a sweet apple finish.",
      "image": "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        }
      }
    },
    {
      "name": "Mango Tango Smoothie",
      "price": 16000.00,
      "description": "Mango and passionfruit tropical blend.",
      "image": "https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        }
      }
    },
    {
      "name": "Beetroot Energy Blast",
      "price": 15000.00,
      "description": "Beetroot, ginger, and lemon for a natural boost.",
      "image": "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 4000.00
        }
      }
    },
    {
      "name": "Acai Berry Smoothie",
      "price": 20000.00,
      "description": "Premium acai berries blended with banana and guarana.",
      "image": "https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&q=80&w=800",
      "options": {
        "topping": ["None", "Granola", "Coconut Flakes"]
      },
      "optionPriceModifiers": {
        "topping": {
          "Granola": 3000.00,
          "Coconut Flakes": 1500.00
        }
      }
    }
  ],
  "Savory Sandwiches": [
    {
      "name": "Grilled Chicken Pesto",
      "price": 32000.00,
      "description": "Grilled chicken, basil pesto, mozzarella, and tomatoes.",
      "image": "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&q=80&w=800",
      "options": {
        "bread": ["Ciabatta", "Sourdough", "Gluten-Free"],
        "extra": ["None", "Extra Chicken", "Avocado"]
      },
      "optionPriceModifiers": {
        "bread": {
          "Gluten-Free": 4500.00
        },
        "extra": {
          "Extra Chicken": 9000.00,
          "Avocado": 6000.00
        }
      }
    },
    {
      "name": "Turkey & Swiss Club",
      "price": 30000.00,
      "description": "Roasted turkey, Swiss cheese, bacon, lettuce, and mayo.",
      "image": "https://images.unsplash.com/photo-1553909489-cd47e0907980?auto=format&fit=crop&q=80&w=800",
      "options": {
        "bread": ["White", "Whole Wheat", "Multigrain"]
      }
    },
    {
      "name": "Roast Beef Dip",
      "price": 36000.00,
      "description": "Thinly sliced roast beef on a baguette with au jus.",
      "image": "https://images.unsplash.com/photo-1559466273-d95e72debaf8?auto=format&fit=crop&q=80&w=800",
      "options": {
        "cheese": ["None", "Provolone", "Swiss"]
      },
      "optionPriceModifiers": {
        "cheese": {
          "Provolone": 3000.00,
          "Swiss": 3000.00
        }
      }
    },
    {
      "name": "Caprese Panini",
      "price": 28000.00,
      "description": "Fresh mozzarella, tomatoes, basil, and balsamic glaze.",
      "image": "https://images.unsplash.com/photo-1539252554453-80ab65ce3586?auto=format&fit=crop&q=80&w=800",
      "options": {
        "extra": ["None", "Prosciutto", "Chicken"]
      },
      "optionPriceModifiers": {
        "extra": {
          "Prosciutto": 9000.00,
          "Chicken": 7500.00
        }
      }
    },
    {
      "name": "Tuna Melt",
      "price": 28000.00,
      "description": "Tuna salad with melted cheddar on toasted rye.",
      "image": "https://images.unsplash.com/photo-1540713434306-58505cf1b6fc?auto=format&fit=crop&q=80&w=800",
      "options": {
        "bread": ["Rye", "Sourdough"]
      }
    },
    {
      "name": "Veggie Hummus Wrap",
      "price": 25000.00,
      "description": "Hummus, cucumber, peppers, presidency, and feta in a wrap.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800",
      "options": {
        "protein": ["None", "Falafel", "Grilled Tofu"]
      },
      "optionPriceModifiers": {
        "protein": {
          "Falafel": 6000.00,
          "Grilled Tofu": 6000.00
        }
      }
    },
    {
      "name": "BBQ Pulled Pork Sliders",
      "price": 34000.00,
      "description": "Slow-cooked pulled pork with coleslaw on brioche buns.",
      "image": "https://images.unsplash.com/photo-1521305916504-4a1121188589?auto=format&fit=crop&q=80&w=800",
      "options": {
        "quantity": ["2 Sliders", "3 Sliders"]
      },
      "optionPriceModifiers": {
        "quantity": {
          "3 Sliders": 10500.00
        }
      }
    },
    {
      "name": "BLT Supreme",
      "price": 28000.00,
      "description": "Bacon, lettuce, tomato, and avocado on toasted sourdough.",
      "image": "https://images.unsplash.com/photo-1619096252214-ef06c45683e3?auto=format&fit=crop&q=80&w=800",
      "options": {
        "extra_bacon": ["No", "Yes"]
      },
      "optionPriceModifiers": {
        "extra_bacon": {
          "Yes": 6000.00
        }
      }
    },
    {
      "name": "Falafel Wrap",
      "price": 28000.00,
      "description": "Crispy falafel with tahini, pickles, and salad.",
      "image": "https://images.unsplash.com/photo-1547496502-affa22d38842?auto=format&fit=crop&q=80&w=800",
      "options": {
        "sauce": ["Tahini", "Spicy Harissa", "Garlic Sauce"]
      }
    },
    {
      "name": "Italian Sub",
      "price": 35000.00,
      "description": "Salami, ham, pepperoni, provolone, and Italian dressing.",
      "image": "https://images.unsplash.com/photo-1509722747041-616f39b57569?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["6 inch", "12 inch"]
      },
      "optionPriceModifiers": {
        "size": {
          "12 inch": 15000.00
        }
      }
    },
    {
      "name": "Reuben Sandwich",
      "price": 38000.00,
      "description": "Corned beef, sauerkraut, Swiss cheese, and Russian dressing.",
      "image": "https://images.unsplash.com/photo-1534422298391-e4f8c170db06?auto=format&fit=crop&q=80&w=800",
      "options": {
        "meat_amount": ["Regular", "Extra Meat"]
      },
      "optionPriceModifiers": {
        "meat_amount": {
          "Extra Meat": 12000.00
        }
      }
    },
    {
      "name": "Egg Salad Croissant",
      "price": 24000.00,
      "description": "Creamy egg salad on a flaky butter croissant.",
      "image": "https://images.unsplash.com/photo-1550617931-e17a7b70dce2?auto=format&fit=crop&q=80&w=800",
      "options": {
        "extra": ["None", "Bacon Bits", "Chives"]
      },
      "optionPriceModifiers": {
        "extra": {
          "Bacon Bits": 3000.00
        }
      }
    }
  ],
  "Dessert Cakes": [
    {
      "name": "Red Velvet Slice",
      "price": 12000.00,
      "description": "Classic red velvet cake with cream cheese frosting.",
      "image": "https://images.unsplash.com/photo-1586788680434-30d324671ff6?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Single Slice", "Whole Cake"]
      },
      "optionPriceModifiers": {
        "size": {
          "Whole Cake": 100000.00
        }
      }
    },
    {
      "name": "New York Cheesecake",
      "price": 14000.00,
      "description": "Rich and creamy cheesecake with a graham cracker crust.",
      "image": "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&q=80&w=800",
      "options": {
        "topping": ["Plain", "Strawberry Sauce", "Blueberry Sauce"]
      },
      "optionPriceModifiers": {
        "topping": {
          "Strawberry Sauce": 3000.00,
          "Blueberry Sauce": 3000.00
        }
      }
    },
    {
      "name": "Chocolate Lava Cake",
      "price": 16000.00,
      "description": "Warm chocolate cake with a molten center.",
      "image": "https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&q=80&w=800",
      "options": {
        "side": ["None", "Vanilla Ice Cream", "Whipped Cream"]
      },
      "optionPriceModifiers": {
        "side": {
          "Vanilla Ice Cream": 6000.00,
          "Whipped Cream": 3000.00
        }
      }
    },
    {
      "name": "Carrot Cake",
      "price": 12000.00,
      "description": "Spiced carrot cake with walnuts and cream cheese frosting.",
      "image": "https://images.unsplash.com/photo-1536565465111-f94f20463090?auto=format&fit=crop&q=80&w=800",
      "options": {
        "extra_walnuts": ["No", "Yes"]
      },
      "optionPriceModifiers": {
        "extra_walnuts": {
          "Yes": 1500.00
        }
      }
    },
    {
      "name": "Tiramisu",
      "price": 15000.00,
      "description": "Italian dessert with coffee-soaked ladyfingers and mascarpone.",
      "image": "https://images.unsplash.com/photo-1571877223200-581709df8224?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Lemon Drizzle Cake",
      "price": 10000.00,
      "description": "Zesty lemon sponge with a crunchy sugar glaze.",
      "image": "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Black Forest Gateau",
      "price": 15000.00,
      "description": "Chocolate sponge with cherries and whipped cream.",
      "image": "https://images.unsplash.com/photo-1606312619070-d48b4c652a52?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Victoria Sponge",
      "price": 12000.00,
      "description": "Classic sponge cake with jam and cream.",
      "image": "https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Salted Caramel Tart",
      "price": 14000.00,
      "description": "Buttery pastry filled with salted caramel and chocolate ganache.",
      "image": "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Blueberry Muffin Cake",
      "price": 9000.00,
      "description": "Giant muffin-style cake bursting with fresh blueberries.",
      "image": "https://images.unsplash.com/photo-1607958996333-41aef7caefaa?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Coffee Walnut Cake",
      "price": 12000.00,
      "description": "Rich coffee-flavored sponge with crunchy walnuts.",
      "image": "https://images.unsplash.com/photo-1509482560494-4126f8225994?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Rainbow Layer Cake",
      "price": 15000.00,
      "description": "Colorful multi-layered cake with vanilla frosting.",
      "image": "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Healthy Bowls": [
    {
      "name": "Quinoa Buddha Bowl",
      "price": 25000.00,
      "description": "Quinoa, roasted sweet potato, kale, chickpeas, and tahini dressing.",
      "image": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=800",
      "options": {
        "protein": ["None", "Grilled Chicken", "Tofu", "Salmon"]
      },
      "optionPriceModifiers": {
        "protein": {
          "Grilled Chicken": 8000.00,
          "Tofu": 6000.00,
          "Salmon": 12000.00
        }
      }
    },
    {
      "name": "Teriyaki Salmon Bowl",
      "price": 35000.00,
      "description": "Grilled salmon with teriyaki glaze, brown rice, and steamed broccoli.",
      "image": "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&q=80&w=800",
      "options": {
        "rice": ["Brown Rice", "White Rice", "Cauliflower Rice"]
      },
      "optionPriceModifiers": {
        "rice": {
          "Cauliflower Rice": 4000.00
        }
      }
    },
    {
      "name": "Mediterranean Chickpea Bowl",
      "price": 22000.00,
      "description": "Chickpeas, cucumber, tomatoes, olives, and feta over couscous.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800",
      "options": {
        "extra_feta": ["No", "Yes"]
      },
      "optionPriceModifiers": {
        "extra_feta": {
          "Yes": 1000.00
        }
      }
    },
    {
      "name": "Roasted Veggie Grain Bowl",
      "price": 23000.00,
      "description": "Seasonal roasted vegetables over farro with lemon vinaigrette.",
      "image": "https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Poke Bowl",
      "price": 32000.00,
      "description": "Fresh raw fish with avocado, edamame, and seaweed salad.",
      "image": "https://images.unsplash.com/photo-1546069901-e516a6677395?auto=format&fit=crop&q=80&w=800",
      "options": {
        "fish": ["Tuna", "Salmon", "Tofu"],
        "size": ["Regular", "Large"]
      },
      "optionPriceModifiers": {
        "size": {
          "Large": 8000.00
        }
      }
    },
    {
      "name": "Falafel Power Bowl",
      "price": 24000.00,
      "description": "Falafel, hummus, tabbouleh, and mixed greens.",
      "image": "https://images.unsplash.com/photo-1547496502-affa22d38842?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Southwest Chicken Bowl",
      "price": 28000.00,
      "description": "Grilled chicken, black beans, corn, avocado, and chipotle ranch.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Tofu Stir-Fry Bowl",
      "price": 23000.00,
      "description": "Crispy tofu with mixed vegetables in a ginger soy sauce.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Kale Caesar Bowl",
      "price": 21000.00,
      "description": "Massaged kale with parmesan, croutons, and Caesar dressing.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800",
      "options": {
        "protein": ["None", "Grilled Chicken", "Shrimp"]
      },
      "optionPriceModifiers": {
        "protein": {
          "Grilled Chicken": 8000.00,
          "Shrimp": 12000.00
        }
      }
    },
    {
      "name": "Sweet Potato & Black Bean Bowl",
      "price": 22000.00,
      "description": "Roasted sweet potato, black beans, and brown rice with lime.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Asian Noodle Bowl",
      "price": 25000.00,
      "description": "Rice noodles with shredded carrots, peanuts, and cilantro.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Harvest Salad Bowl",
      "price": 23000.00,
      "description": "Mixed greens with apples, walnuts, and goat cheese.",
      "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Electronics: Smartphones": [
    {
      "name": "iPhone 15 Pro Max",
      "price": 1850000.00,
      "description": "A17 Pro chip, titanium design, and advanced camera system.",
      "image": "https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&q=80&w=800",
      "options": {
        "storage": ["256GB", "512GB", "1TB"],
        "color": ["Natural Titanium", "Blue Titanium", "Black Titanium"]
      },
      "optionPriceModifiers": {
        "storage": {
          "512GB": 250000.00,
          "1TB": 500000.00
        }
      },
      "color_images": {
        "Natural Titanium": "https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&q=80&w=800",
        "Blue Titanium": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&q=80&w=800",
        "Black Titanium": "https://images.unsplash.com/photo-1696446702183-cbd13d78e1e7?auto=format&fit=crop&q=80&w=800"
      }
    },
    {
      "name": "Samsung Galaxy S24 Ultra",
      "price": 1650000.00,
      "description": "Galaxy AI, 200MP camera, and S Pen included.",
      "image": "https://images.unsplash.com/photo-1707230560201-90089e7a7065?auto=format&fit=crop&q=80&w=800",
      "options": {
        "storage": ["256GB", "512GB", "1TB"],
        "color": ["Titanium Gray", "Titanium Black", "Titanium Violet"]
      },
      "optionPriceModifiers": {
        "storage": {
          "512GB": 150000.00,
          "1TB": 350000.00
        }
      },
      "color_images": {
        "Titanium Gray": "https://images.unsplash.com/photo-1707230560201-90089e7a7065?auto=format&fit=crop&q=80&w=800",
        "Titanium Black": "https://images.unsplash.com/photo-1708433306893-605697079201?auto=format&fit=crop&q=80&w=800",
        "Titanium Violet": "https://images.unsplash.com/photo-1708433306915-0f6222880004?auto=format&fit=crop&q=80&w=800"
      }
    },
    {
      "name": "Google Pixel 8 Pro",
      "price": 1200000.00,
      "description": "The best of Google AI and the most advanced Pixel camera.",
      "image": "https://images.unsplash.com/photo-1696426571060-6e4695034685?auto=format&fit=crop&q=80&w=800",
      "options": {
        "storage": ["128GB", "256GB", "512GB"]
      },
      "optionPriceModifiers": {
        "storage": {
          "256GB": 80000.00,
          "512GB": 180000.00
        }
      }
    },
    {
      "name": "OnePlus 12",
      "price": 950000.00,
      "description": "Smooth Beyond Belief. 4th Gen Hasselblad Camera for Mobile.",
      "image": "https://images.unsplash.com/photo-1710150937667-270889211c00?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Xiaomi 14 Ultra",
      "price": 1400000.00,
      "description": "Lens to Legend. Leica Summilux optical lens.",
      "image": "https://images.unsplash.com/photo-1710150937667-270889211c00?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Electronics: Laptops": [
    {
      "name": "MacBook Pro 14\" M3",
      "price": 2400000.00,
      "description": "The most advanced chips ever built for a personal computer.",
      "image": "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=800",
      "options": {
        "memory": ["8GB", "16GB", "24GB"],
        "storage": ["512GB", "1TB", "2TB"]
      },
      "optionPriceModifiers": {
        "memory": {
          "16GB": 200000.00,
          "24GB": 400000.00
        },
        "storage": {
          "1TB": 200000.00,
          "2TB": 600000.00
        }
      }
    },
    {
      "name": "Dell XPS 13",
      "price": 1800000.00,
      "description": "Stunning design, powerful performance, and a vibrant display.",
      "image": "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800",
      "options": {
        "processor": ["Intel Core i5", "Intel Core i7"],
        "ram": ["16GB", "32GB"]
      },
      "optionPriceModifiers": {
        "processor": {
          "Intel Core i7": 150000.00
        },
        "ram": {
          "32GB": 100000.00
        }
      }
    },
    {
      "name": "HP Spectre x360",
      "price": 1950000.00,
      "description": "Premium 2-in-1 laptop with a stunning OLED display.",
      "image": "https://images.unsplash.com/photo-1544006659-f0b21f04cb1d?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "ASUS ROG Zephyrus G14",
      "price": 2100000.00,
      "description": "The world's most powerful 14-inch gaming laptop.",
      "image": "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Lenovo Legion Slim 7i",
      "price": 1750000.00,
      "description": "Sleek, powerful, and ready for any challenge.",
      "image": "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Electronics: Audio": [
    {
      "name": "Sony WH-1000XM5",
      "price": 450000.00,
      "description": "Industry-leading noise canceling with exceptional sound quality.",
      "image": "https://images.unsplash.com/photo-1613040809024-b4ef7ba99bc3?auto=format&fit=crop&q=80&w=800",
      "options": {
        "color": ["Black", "Platinum Silver", "Midnight Blue"]
      }
    },
    {
      "name": "AirPods Pro (2nd Gen)",
      "price": 320000.00,
      "description": "Active Noise Cancellation, Transparency mode, and personalized spatial audio.",
      "image": "https://images.unsplash.com/photo-1588423770574-91993ca06f42?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "JBL Flip 6",
      "price": 120000.00,
      "description": "Powerful sound and deep bass in a portable, waterproof speaker.",
      "image": "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Bose QuietComfort Ultra",
      "price": 520000.00,
      "description": "World-class noise cancellation, quieter than ever before.",
      "image": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Sennheiser Momentum 4",
      "price": 480000.00,
      "description": "Superior sound quality with 60 hours of battery life.",
      "image": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Electronics: Accessories": [
    {
      "name": "Apple Watch Series 9",
      "price": 650000.00,
      "description": "Smarter. Brighter. Mightier.",
      "image": "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Samsung Galaxy Watch 6",
      "price": 450000.00,
      "description": "Know your health. Better your sleep.",
      "image": "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Logitech MX Master 3S",
      "price": 150000.00,
      "description": "An icon remastered. Quiet clicks and 8K DPI tracking.",
      "image": "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Anker 737 Power Bank",
      "price": 185000.00,
      "description": "Ultra-powerful two-way charging with the latest Power Delivery 3.1.",
      "image": "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Razer BlackWidow V4 Pro",
      "price": 280000.00,
      "description": "The ultimate mechanical gaming keyboard.",
      "image": "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Footwear: Male": [
    {
      "name": "Nike Air Max 270",
      "price": 185000.00,
      "description": "Nike's first lifestyle Air Max brings you style, comfort and big attitude.",
      "image": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["40", "41", "42", "43", "44", "45"],
        "color": ["Black/White", "Red/Black", "Triple White"]
      },
      "color_images": {
        "Black/White": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800",
        "Red/Black": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800",
        "Triple White": "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&q=80&w=800"
      }
    },
    {
      "name": "Adidas Ultraboost Light",
      "price": 210000.00,
      "description": "Epic energy. Lightest ever. Experience the ultimate in comfort.",
      "image": "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["40", "41", "42", "43", "44", "45"],
        "color": ["Core Black", "Cloud White", "Solar Red"]
      },
      "color_images": {
        "Core Black": "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&q=80&w=800",
        "Cloud White": "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800",
        "Solar Red": "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&q=80&w=800"
      }
    },
    {
      "name": "Leather Chelsea Boots",
      "price": 120000.00,
      "description": "Classic leather boots for a sophisticated look.",
      "image": "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["40", "41", "42", "43", "44", "45"],
        "color": ["Black", "Brown", "Tan"]
      }
    },
    {
      "name": "Puma RS-X Efekt",
      "price": 145000.00,
      "description": "Bold, retro-inspired sneakers with modern cushioning.",
      "image": "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "New Balance 550",
      "price": 165000.00,
      "description": "The return of a legend. Simple, clean, and not over-designed.",
      "image": "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Vans Old Skool",
      "price": 85000.00,
      "description": "The classic skate shoe and first to bare the iconic sidestripe.",
      "image": "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Timberland 6-Inch Boot",
      "price": 245000.00,
      "description": "The original waterproof boot. Rugged and durable.",
      "image": "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Clarks Wallabee",
      "price": 175000.00,
      "description": "An iconic classic with its moccasin construction and structural silhouette.",
      "image": "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Footwear: Female": [
    {
      "name": "Stiletto Heels",
      "price": 75000.00,
      "description": "Elegant stiletto heels for special occasions.",
      "image": "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["36", "37", "38", "39", "40", "41"],
        "color": ["Nude", "Black", "Red", "Gold"]
      }
    },
    {
      "name": "Platform Sneakers",
      "price": 95000.00,
      "description": "Trendy platform sneakers for everyday comfort and style.",
      "image": "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["36", "37", "38", "39", "40", "41"],
        "color": ["White", "Pink", "Beige"]
      }
    },
    {
      "name": "Ankle Strap Sandals",
      "price": 55000.00,
      "description": "Chic sandals with a comfortable ankle strap.",
      "image": "https://images.unsplash.com/photo-1562273103-919a666d5a77?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["36", "37", "38", "39", "40", "41"],
        "color": ["Black", "Silver", "Tan"]
      }
    },
    {
      "name": "Ballet Flats",
      "price": 45000.00,
      "description": "Classic and comfortable ballet flats for any outfit.",
      "image": "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Converse Chuck Taylor",
      "price": 65000.00,
      "description": "The most iconic sneaker in the world.",
      "image": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Dr. Martens 1460",
      "price": 220000.00,
      "description": "The original Dr. Martens boot. Built to last.",
      "image": "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Birkenstock Arizona",
      "price": 125000.00,
      "description": "The legendary two-strap sandal. Timeless and comfortable.",
      "image": "https://images.unsplash.com/photo-1562273103-919a666d5a77?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Steve Madden Carrson",
      "price": 85000.00,
      "description": "Classic block heel sandal for any occasion.",
      "image": "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Furniture: Living Room": [
    {
      "name": "Velvet 3-Seater Sofa",
      "price": 850000.00,
      "description": "Luxurious velvet sofa with gold-finished legs.",
      "image": "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800",
      "options": {
        "color": ["Emerald Green", "Royal Blue", "Charcoal Gray"]
      }
    },
    {
      "name": "Marble Coffee Table",
      "price": 320000.00,
      "description": "Elegant marble top table with a minimalist metal frame.",
      "image": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800",
      "options": {
        "shape": ["Round", "Rectangular"]
      },
      "optionPriceModifiers": {
        "shape": {
          "Rectangular": 50000.00
        }
      }
    },
    {
      "name": "Modern Armchair",
      "price": 180000.00,
      "description": "Comfortable and stylish armchair with wooden accents.",
      "image": "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "L-Shaped Sectional Sofa",
      "price": 1200000.00,
      "description": "Spacious and comfortable sectional for the whole family.",
      "image": "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "TV Stand Unit",
      "price": 250000.00,
      "description": "Sleek TV stand with ample storage for media devices.",
      "image": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Furniture: Dining Room": [
    {
      "name": "6-Seater Dining Set",
      "price": 750000.00,
      "description": "Solid wood dining table with 6 upholstered chairs.",
      "image": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Bar Stools (Set of 2)",
      "price": 120000.00,
      "description": "Modern adjustable bar stools with leather seats.",
      "image": "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Furniture: Office": [
    {
      "name": "Ergonomic Office Chair",
      "price": 280000.00,
      "description": "High-back mesh chair with lumbar support.",
      "image": "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Standing Desk",
      "price": 420000.00,
      "description": "Electric height-adjustable desk for a healthier workspace.",
      "image": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Bookshelf Unit",
      "price": 185000.00,
      "description": "Modern bookshelf with multiple tiers for your collection.",
      "image": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Filing Cabinet",
      "price": 95000.00,
      "description": "Secure and organized storage for your important documents.",
      "image": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Furniture: Bedroom": [
    {
      "name": "King Size Bed Frame",
      "price": 550000.00,
      "description": "Sturdy and elegant bed frame with a padded headboard.",
      "image": "https://images.unsplash.com/photo-1505693419148-403bb22b9f11?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Queen", "King"]
      },
      "optionPriceModifiers": {
        "size": {
          "King": 100000.00
        }
      }
    },
    {
      "name": "Memory Foam Mattress",
      "price": 450000.00,
      "description": "Pressure-relieving memory foam for the perfect night's sleep.",
      "image": "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Clothes: Male": [
    {
      "name": "Premium Cotton Oxford Shirt",
      "price": 45000.00,
      "description": "Classic fit oxford shirt made from 100% premium cotton.",
      "image": "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["S", "M", "L", "XL", "XXL"],
        "color": ["White", "Light Blue", "Pink"]
      }
    },
    {
      "name": "Slim Fit Chinos",
      "price": 35000.00,
      "description": "Versatile chinos with a hint of stretch for comfort.",
      "image": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["30", "32", "34", "36", "38"],
        "color": ["Khaki", "Navy", "Olive", "Black"]
      }
    },
    {
      "name": "Denim Jacket",
      "price": 65000.00,
      "description": "Timeless denim jacket with a rugged finish.",
      "image": "https://images.unsplash.com/photo-1576905341939-4028f60ae357?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Graphic T-Shirt",
      "price": 15000.00,
      "description": "Soft cotton t-shirt with a unique graphic print.",
      "image": "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Linen Button-Down",
      "price": 38000.00,
      "description": "Breathable linen shirt for a relaxed summer look.",
      "image": "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Cargo Joggers",
      "price": 32000.00,
      "description": "Comfortable joggers with multiple utility pockets.",
      "image": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Wool Blend Overcoat",
      "price": 125000.00,
      "description": "Classic overcoat for a sharp, sophisticated look.",
      "image": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Leather Biker Jacket",
      "price": 185000.00,
      "description": "Rugged leather jacket with a modern fit.",
      "image": "https://images.unsplash.com/photo-1576905341939-4028f60ae357?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Clothes: Female": [
    {
      "name": "Floral Summer Dress",
      "price": 55000.00,
      "description": "Lightweight and breezy floral dress perfect for summer days.",
      "image": "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["XS", "S", "M", "L", "XL"],
        "pattern": ["Blue Floral", "Red Floral", "Yellow Daisy"]
      }
    },
    {
      "name": "High-Waisted Skinny Jeans",
      "price": 42000.00,
      "description": "Classic skinny jeans with a flattering high-waist fit.",
      "image": "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["24", "26", "28", "30", "32"],
        "wash": ["Light Wash", "Medium Wash", "Dark Wash", "Black"]
      }
    },
    {
      "name": "Silk Blouse",
      "price": 48000.00,
      "description": "Elegant silk blouse with a soft sheen.",
      "image": "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Midi Skirt",
      "price": 38000.00,
      "description": "Versatile midi skirt with a comfortable elastic waist.",
      "image": "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Oversized Blazer",
      "price": 75000.00,
      "description": "Trendy oversized blazer for a chic, professional look.",
      "image": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Knit Cardigan",
      "price": 45000.00,
      "description": "Soft and cozy knit cardigan for layering.",
      "image": "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Leather Tote Bag",
      "price": 85000.00,
      "description": "Spacious leather tote for all your essentials.",
      "image": "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Cashmere Scarf",
      "price": 55000.00,
      "description": "Luxuriously soft cashmere scarf for cold days.",
      "image": "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800"
    }
  ],
  "Specialty Cold Drinks": [
    {
      "name": "Iced Caramel Macchiato",
      "price": 12000.00,
      "description": "Espresso with milk and vanilla syrup, topped with caramel drizzle.",
      "image": "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz", "24oz"],
        "milk": ["Whole Milk", "Oat Milk", "Almond Milk"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 2000.00,
          "24oz": 4000.00
        },
        "milk": {
          "Oat Milk": 1500.00,
          "Almond Milk": 1500.00
        }
      }
    },
    {
      "name": "Strawberry Lemonade",
      "price": 10000.00,
      "description": "Freshly squeezed lemonade with real strawberry puree.",
      "image": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 3000.00
        }
      }
    },
    {
      "name": "Peach Iced Tea",
      "price": 9000.00,
      "description": "House-brewed black tea with natural peach flavor.",
      "image": "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["16oz", "24oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "24oz": 3000.00
        }
      }
    },
    {
      "name": "Vanilla Bean Frappe",
      "price": 14000.00,
      "description": "Blended ice drink with real vanilla bean and whipped cream.",
      "image": "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 2000.00
        }
      }
    },
    {
      "name": "Matcha Cream Frappe",
      "price": 16000.00,
      "description": "Blended ceremonial matcha with cream and ice.",
      "image": "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["12oz", "16oz"]
      },
      "optionPriceModifiers": {
        "size": {
          "16oz": 750.00
        }
      }
    },
    {
      "name": "Sparkling Hibiscus Tea",
      "price": 11000.00,
      "description": "Fizzy hibiscus tea with a hint of lime.",
      "image": "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Iced Mocha Latte",
      "price": 13000.00,
      "description": "Rich chocolate and espresso over ice.",
      "image": "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Passionfruit Cooler",
      "price": 12000.00,
      "description": "Refreshing passionfruit and citrus blend.",
      "image": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Vietnamese Iced Coffee",
      "price": 13000.00,
      "description": "Strong coffee with sweetened condensed milk over ice.",
      "image": "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Blue Raspberry Slushie",
      "price": 9000.00,
      "description": "Classic blue raspberry flavored ice slush.",
      "image": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Mint Lime Mojito",
      "price": 13000.00,
      "description": "Non-alcoholic refreshing mint and lime drink.",
      "image": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800"
    },
    {
      "name": "Chocolate Milkshake",
      "price": 15000.00,
      "description": "Thick and creamy chocolate milkshake.",
      "image": "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&q=80&w=800",
      "options": {
        "size": ["Regular", "Large"],
        "extra_syrup": ["No", "Yes"]
      },
      "optionPriceModifiers": {
        "size": {
          "Large": 4000.00
        },
        "extra_syrup": {
          "Yes": 1500.00
        }
      }
    }
  ]
};

const EXTRA_PRODUCTS_BY_CATEGORY: Record<string, any[]> = {
  "Signature Coffee": [
    { name: "Caramel Macchiato Royale", price: 9500, description: "Velvety steamed milk marked with rich espresso and salted butterscotch caramel.", image: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800", options: { size: ["Regular", "Large"] }, optionPriceModifiers: { size: { Large: 2500 } } },
    { name: "Hazelnut Cortado", price: 7500, description: "Equal parts double ristretto and silky microfoam infused with roasted Piedmont hazelnut.", image: "https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?auto=format&fit=crop&q=80&w=800" },
    { name: "Ethiopian Pour-Over", price: 8500, description: "Hand-brewed Yirgacheffe filter coffee with bright jasmine and bergamot notes.", image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=800" },
    { name: "Single Origin Flat White", price: 8200, description: "Microfoam poured over a bold double shot of washed Kenyan AA espresso.", image: "https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&q=80&w=800" },
    { name: "Honey Cinnamon Latte", price: 8800, description: "Espresso, wildflower honey, Ceylon cinnamon, and creamy steamed milk.", image: "https://images.unsplash.com/photo-1541167760496-162955ed8a9f?auto=format&fit=crop&q=80&w=800" },
    { name: "Mocha Velour", price: 9200, description: "70% dark Belgian chocolate melted into double espresso and textured milk.", image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=800" },
    { name: "Ristretto Bianco", price: 7200, description: "Intense double ristretto balanced with ultra-smooth flat microfoam.", image: "https://images.unsplash.com/photo-1497933321027-94483f1585de?auto=format&fit=crop&q=80&w=800" },
    { name: "Maple Pecan Cappuccino", price: 9000, description: "Classic cappuccino sweetened with pure Vermont maple and toasted pecan notes.", image: "https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&q=80&w=800" },
    { name: "Vanilla Bean Espresso Tonic", price: 8600, description: "Chilled botanical tonic water layered with bright espresso and Madagascar vanilla.", image: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800" },
    { name: "Turkish Cardamom Coffee", price: 7800, description: "Finely ground Arabica simmered in copper ibrik with aromatic green cardamom.", image: "https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?auto=format&fit=crop&q=80&w=800" },
    { name: "Cafe Cubano Reserve", price: 7000, description: "Dark roast espresso whipped with raw demerara espuma for a sweet crema.", image: "https://images.unsplash.com/photo-1497933321027-94483f1585de?auto=format&fit=crop&q=80&w=800" },
    { name: "Smoked Sea Salt Mocha", price: 9600, description: "Rich cocoa espresso finished with flaky Maldon sea salt over microfoam.", image: "https://images.unsplash.com/photo-1541167760496-162955ed8a9f?auto=format&fit=crop&q=80&w=800" },
    { name: "Almond Milk Affogato", price: 9800, description: "Artisanal vanilla gelato drowned in a piping hot Zenith espresso shot.", image: "https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&q=80&w=800" },
    { name: "Brown Sugar Shaken Espresso", price: 9200, description: "Blonde espresso shaken over ice with brown sugar syrup and oat milk.", image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=800" },
    { name: "Irish Cream Reserve Coffee", price: 9400, description: "Zero-proof Irish cream infused brew topped with softly whipped vanilla cream.", image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=800" },
    { name: "Lavender Miel Latte", price: 8900, description: "Floral culinary lavender steamed with raw honey and double espresso.", image: "https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&q=80&w=800" },
    { name: "Double Espresso Con Panna", price: 6800, description: "Velvety double shot crowned with lightly sweetened house Chantilly cream.", image: "https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?auto=format&fit=crop&q=80&w=800" }
  ],
  "Artisanal Tea": [
    { name: "Jasmine Silver Needle", price: 8500, description: "Delicate white tea buds naturally scented overnight with fresh jasmine blossoms.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Moroccan Mint Infusion", price: 7200, description: "Crisp gunpowder green tea steeped with fresh crushed spearmint leaves.", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Darjeeling First Flush", price: 9200, description: "Spring-harvested Himalayan leaves with floral muscatel crispness.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Roasted Oolong Reserve", price: 8800, description: "Charcoal-roasted Wuyi mountain oolong with warm toasted stone-fruit aroma.", image: "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800" },
    { name: "Spiced Chai Masala", price: 8500, description: "Assam black tea simmered with fresh ginger, cardamom, cloves, and oat milk.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Chamomile Blossom Tisane", price: 6800, description: "Whole Egyptian chamomile flowers steeped for a soothing, caffeine-free cup.", image: "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&q=80&w=800" },
    { name: "White Peony Reserve", price: 8400, description: "Fujian Pai Mu Tan white tea offering sweet melon and honeyed hay notes.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Smoked Lapsang Souchong", price: 7900, description: "Traditional pine-smoked black tea with bold, campfire depth.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Hibiscus Rosehip Blend", price: 7500, description: "Ruby-red botanical infusion bursting with tart hibiscus and wild rosehip.", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Genmaicha Green Tea", price: 7600, description: "Japanese sencha blended with popped roasted brown rice for nutty warmth.", image: "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800" },
    { name: "Sencha Imperial Reserve", price: 8600, description: "First-harvest steamed Japanese green tea with vibrant umami sweetness.", image: "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800" },
    { name: "Kashmiri Kahwa Spiced Tea", price: 9500, description: "Green tea infused with saffron threads, crushed almonds, and cinnamon bark.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Peach Blossom White Tea", price: 8200, description: "Light white tea leaves paired with sun-ripened white peach nectar notes.", image: "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&q=80&w=800" },
    { name: "Rooibos Vanilla Chai", price: 7800, description: "South African red bush tea blended with Madagascar vanilla and warm spices.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" },
    { name: "Tieguanyin Iron Goddess", price: 9000, description: "Floral jade oolong roasted lightly for a creamy, lingering orchid finish.", image: "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800" },
    { name: "Peppermint Eucalyptus Brew", price: 7000, description: "Cooling organic peppermint leaves balanced with crisp eucalyptus botanicals.", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Chrysanthemum Honey Tea", price: 7600, description: "Whole dried chrysanthemum blossoms sweetened gently with wildflower honey.", image: "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&q=80&w=800" },
    { name: "Golden Turmeric Ginger Tea", price: 8000, description: "Fresh turmeric root, fiery ginger, and cracked black pepper wellness brew.", image: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cbf9?auto=format&fit=crop&q=80&w=800" }
  ],
  "Gourmet Pastries": [
    { name: "Almond Frangipane Croissant", price: 8500, description: "Twice-baked butter croissant stuffed with toasted almond cream and flaked almonds.", image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=800" },
    { name: "Pain au Chocolat Artisanal", price: 7500, description: "Golden laminated pastry enclosing dual batons of dark Valrhona chocolate.", image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=800" },
    { name: "Cardamom Morning Bun", price: 6800, description: "Braided Swedish brioche swirled with freshly ground cardamom and pearl sugar.", image: "https://images.unsplash.com/photo-1509482560494-4126f8225994?auto=format&fit=crop&q=80&w=800" },
    { name: "Raspberry Danish Crown", price: 7800, description: "Crisp danish pastry cradling vanilla pastry cream and tangy raspberry compote.", image: "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&q=80&w=800" },
    { name: "Salted Caramel Kouign-Amann", price: 8200, description: "Breton caramelized laminated pastry with a crisp sugar crust and tender crumb.", image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=800" },
    { name: "Matcha White Chocolate Scone", price: 6500, description: "Tender buttermilk scone folded with ceremonial Uji matcha and creamy white chocolate.", image: "https://images.unsplash.com/photo-1607958996333-41aef7caefaa?auto=format&fit=crop&q=80&w=800" },
    { name: "Lemon Poppyseed Brioche", price: 6800, description: "Featherlight French brioche glazed with bright Amalfi lemon zest icing.", image: "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&q=80&w=800" },
    { name: "Cinnamon Swirl Babka Slice", price: 7200, description: "Rich braided yeast loaf ribboned with dark brown sugar and roasted cinnamon.", image: "https://images.unsplash.com/photo-1509482560494-4126f8225994?auto=format&fit=crop&q=80&w=800" },
    { name: "Hazelnut Praline Eclair", price: 8800, description: "Crisp choux shell piped with roasted hazelnut diplomat cream and praline glaze.", image: "https://images.unsplash.com/photo-1525124568695-c4c6cd3ea847?auto=format&fit=crop&q=80&w=800" },
    { name: "Berry Cream Mille-Feuille", price: 9500, description: "Three layers of caramelized puff pastry with Chantilly cream and fresh berries.", image: "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&q=80&w=800" },
    { name: "Classic Butter Madeleine Set", price: 6200, description: "Four warm shell-shaped French sponge cakes scented with browned butter and lemon.", image: "https://images.unsplash.com/photo-1607958996333-41aef7caefaa?auto=format&fit=crop&q=80&w=800" },
    { name: "Savory Gruyere Herb Scone", price: 7000, description: "Flaky savory pastry baked with aged Swiss Gruyere, chives, and cracked pepper.", image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=800" },
    { name: "Apricot Almond Galette", price: 8400, description: "Rustic flaky butter crust folded around roasted honey apricots and frangipane.", image: "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&q=80&w=800" },
    { name: "Dark Chocolate Croissant Twist", price: 7600, description: "Braided puff pastry twisted with dark chocolate custard and cocoa nibs.", image: "https://images.unsplash.com/photo-1525124568695-c4c6cd3ea847?auto=format&fit=crop&q=80&w=800" },
    { name: "Vanilla Bean Canele Duo", price: 7900, description: "Traditional Bordeaux pastries with beeswax caramelized crust and custardy heart.", image: "https://images.unsplash.com/photo-1509482560494-4126f8225994?auto=format&fit=crop&q=80&w=800" },
    { name: "Apple Streusel Tartlet", price: 7400, description: "Spiced heirloom apple filling under buttery cinnamon oat crumble.", image: "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&q=80&w=800" },
    { name: "Espresso Tiramisu Danish", price: 8600, description: "Flaky pastry filled with mascarpone mousse, espresso sponge, and cocoa dusting.", image: "https://images.unsplash.com/photo-1525124568695-c4c6cd3ea847?auto=format&fit=crop&q=80&w=800" }
  ],
  "Breakfast Platters": [
    { name: "Shakshuka Baked Eggs", price: 33000, description: "Two farm eggs poached in spiced smoky tomato pepper ragout with grilled sourdough.", image: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&q=80&w=800" },
    { name: "Smoked Brisket Hash", price: 42000, description: "Slow-smoked beef brisket tossed with crispy rosemary potatoes and two sunny eggs.", image: "https://images.unsplash.com/photo-1546833998-877b37c2e5c6?auto=format&fit=crop&q=80&w=800" },
    { name: "Ricotta Blueberry Hotcakes", price: 29000, description: "Lemon-ricotta pancakes studded with wild blueberries and cultured maple butter.", image: "https://images.unsplash.com/photo-1528448443353-8326690f055a?auto=format&fit=crop&q=80&w=800" },
    { name: "Chorizo Breakfast Tacos", price: 31000, description: "Three warm corn tortillas with spiced chorizo, soft-scrambled eggs, and cotija.", image: "https://images.unsplash.com/photo-1564758564527-b97d79cb27c1?auto=format&fit=crop&q=80&w=800" },
    { name: "Huevos Rancheros Skillet", price: 32000, description: "Crispy tortillas topped with black beans, two fried eggs, ranchero salsa, and avocado.", image: "https://images.unsplash.com/photo-1550338300-f9a475b50ba2?auto=format&fit=crop&q=80&w=800" },
    { name: "Truffle Scrambled Croissant", price: 34000, description: "Flaky croissant filled with soft truffle-butter scrambled eggs and aged gruyere.", image: "https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&q=80&w=800" },
    { name: "Savory Crepe Florentine", price: 29500, description: "Buckwheat crepe folded around creamed spinach, roasted mushrooms, and poached egg.", image: "https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&q=80&w=800" },
    { name: "Acai Granola Feast Bowl", price: 24500, description: "Thick organic acai blend topped with honey almond granola, kiwi, and cacao nibs.", image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&q=80&w=800" }
  ],
  "Fresh Juices & Smoothies": [
    { name: "Pineapple Mint Cooler", price: 14500, description: "Cold-pressed golden pineapple blended with garden mint and fresh lime.", image: "https://images.unsplash.com/photo-1563227812-0ea4c22e6cc8?auto=format&fit=crop&q=80&w=800" },
    { name: "Blueberry Chia Smoothie", price: 16500, description: "Wild blueberries, soaked chia seeds, Greek yogurt, and Madagascar vanilla.", image: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&q=80&w=800" },
    { name: "Citrus Immunity Shot Trio", price: 11000, description: "Three concentrated cold-pressed shots of turmeric, ginger, cayenne, and lemon.", image: "https://images.unsplash.com/photo-1613478223719-2ab802602422?auto=format&fit=crop&q=80&w=800" },
    { name: "Matcha Banana Green Blend", price: 17500, description: "Ceremonial matcha whisked with ripe banana, spinach, and velvety oat milk.", image: "https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&q=80&w=800" },
    { name: "Pomegranate Berry Elixir", price: 16000, description: "Antioxidant-rich ruby pomegranate pressed with tart cherries and strawberries.", image: "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&q=80&w=800" },
    { name: "Cucumber Celery Refresh", price: 13500, description: "Hydrating cold press of crisp organic celery, English cucumber, and green apple.", image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&q=80&w=800" },
    { name: "Papaya Lime Tropical Blend", price: 15500, description: "Ripe island papaya pureed with coconut water, mango, and zesty lime juice.", image: "https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&q=80&w=800" },
    { name: "Espresso Banana Oat Shake", price: 18000, description: "Chilled double espresso blended with frozen banana, rolled oats, and almond butter.", image: "https://images.unsplash.com/photo-1593085512500-5d55148d6f0d?auto=format&fit=crop&q=80&w=800" }
  ],
  "Savory Sandwiches": [
    { name: "Philly Cheesesteak Ciabatta", price: 37000, description: "Seared ribeye slices with caramelized onions and aged provolone on warm ciabatta.", image: "https://images.unsplash.com/photo-1559466273-d95e72debaf8?auto=format&fit=crop&q=80&w=800" },
    { name: "Crispy Chicken Brioche Club", price: 34000, description: "Buttermilk fried chicken thigh, herb slaw, pickles, and spicy aioli on brioche.", image: "https://images.unsplash.com/photo-1521305916504-4a1121188589?auto=format&fit=crop&q=80&w=800" },
    { name: "Smoked Salmon Rye Toast", price: 35000, description: "Open-faced dark rye layered with dill cream cheese, capers, and Norwegian salmon.", image: "https://images.unsplash.com/photo-1540713434306-58505cf1b6fc?auto=format&fit=crop&q=80&w=800" },
    { name: "Banh Mi Heritage Baguette", price: 31000, description: "Chargrilled lemongrass chicken, pickled daikon, cilantro, and chili mayo on baguette.", image: "https://images.unsplash.com/photo-1509722747041-616f39b57569?auto=format&fit=crop&q=80&w=800" },
    { name: "Halloumi & Roasted Pepper Panini", price: 29500, description: "Seared Cypriot halloumi, charred sweet peppers, arugula, and harissa pesto.", image: "https://images.unsplash.com/photo-1539252554453-80ab65ce3586?auto=format&fit=crop&q=80&w=800" },
    { name: "Pastrami Mustard Melt", price: 38500, description: "Pepper-crusted beef pastrami, melted Swiss, and whole-grain mustard on toasted rye.", image: "https://images.unsplash.com/photo-1534422298391-e4f8c170db06?auto=format&fit=crop&q=80&w=800" },
    { name: "Cajun Shrimp Po'Boy", price: 36500, description: "Spiced crisp Gulf shrimp, shredded iceberg, tomato, and house remoulade on French roll.", image: "https://images.unsplash.com/photo-1553909489-cd47e0907980?auto=format&fit=crop&q=80&w=800" },
    { name: "Truffle Mushroom Grilled Cheese", price: 30000, description: "Roasted cremini mushrooms, aged cheddar, fontina, and truffle oil on sourdough.", image: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&q=80&w=800" }
  ],
  "Dessert Cakes": [
    { name: "Opera Chocolate Espresso Cake", price: 15500, description: "Layered almond jaconde sponge soaked in espresso syrup with dark chocolate ganache.", image: "https://images.unsplash.com/photo-1606312619070-d48b4c652a52?auto=format&fit=crop&q=80&w=800" },
    { name: "Mango Passionfruit Mousse Cake", price: 14500, description: "Silky tropical mango mousse set over coconut biscuit with passionfruit mirror glaze.", image: "https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&q=80&w=800" },
    { name: "Pistachio Raspberry Financier Cake", price: 15000, description: "Nutty roasted pistachio sponge layered with tart raspberry curd and cream.", image: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&q=80&w=800" },
    { name: "Basque Burnt Cheesecake", price: 14500, description: "Caramelized high-heat crust with a custard-soft Madagascar vanilla cream center.", image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&q=80&w=800" },
    { name: "Strawberry Shortcake Slice", price: 13000, description: "Cloud-soft Japanese sponge layered with fresh Chantilly cream and ripe strawberries.", image: "https://images.unsplash.com/photo-1586788680434-30d324671ff6?auto=format&fit=crop&q=80&w=800" },
    { name: "Triple Belgian Fudge Cake", price: 16500, description: "Three decadent dark cocoa layers bound in glossy espresso chocolate fudge frosting.", image: "https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&q=80&w=800" },
    { name: "Tres Leches Vanilla Sponge", price: 13500, description: "Light sponge steeped in three milks and topped with cinnamon-dusted whipped cream.", image: "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&q=80&w=800" },
    { name: "Hazelnut Gianduja Torte", price: 16000, description: "Silky Italian milk chocolate and roasted hazelnut praline torte on crisp wafer base.", image: "https://images.unsplash.com/photo-1571877223200-581709df8224?auto=format&fit=crop&q=80&w=800" }
  ],
  "Healthy Bowls": [
    { name: "Moroccan Spiced Lamb Bowl", price: 34000, description: "Harissa-rubbed lamb over spiced couscous with roasted carrots and mint yogurt.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=800" },
    { name: "Chimichurri Steak & Kale Bowl", price: 36000, description: "Sliced seared sirloin, charred corn, baby kale, and herb chimichurri over quinoa.", image: "https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&q=80&w=800" },
    { name: "Sesame Ginger Edamame Bowl", price: 23500, description: "Steamed edamame, avocado, pickled ginger, sesame seeds, and sticky brown rice.", image: "https://images.unsplash.com/photo-1546069901-e516a6677395?auto=format&fit=crop&q=80&w=800" },
    { name: "Greek Herb Chicken Mezze Bowl", price: 29000, description: "Oregano chicken breast, tzatziki, Kalamata olives, cucumber, and warm pita.", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800" },
    { name: "Roasted Cauliflower Tahini Bowl", price: 23000, description: "Turmeric-roasted cauliflower, crispy chickpeas, arugula, and lemon garlic tahini.", image: "https://images.unsplash.com/photo-1547496502-affa22d38842?auto=format&fit=crop&q=80&w=800" },
    { name: "Cajun Blackened Fish Bowl", price: 31000, description: "Spiced white fish fillet with mango salsa, black beans, and cilantro lime rice.", image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&q=80&w=800" },
    { name: "Thai Peanut Crunch Bowl", price: 24500, description: "Shredded red cabbage, snap peas, roasted peanuts, crispy tofu, and ginger peanut sauce.", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800" },
    { name: "Mediterranean Tuna Nicoise Bowl", price: 29500, description: "Flaked olive-oil tuna, soft boiled egg, green beans, baby potatoes, and Dijon vinaigrette.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=800" }
  ],
  "Electronics: Smartphones": [
    { name: "iPhone 15 Pro", price: 1580000, description: "Aerospace titanium enclosure with A17 Pro chip and 3x optical telephoto camera.", image: "https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&q=80&w=800" },
    { name: "iPhone 15 Plus", price: 1320000, description: "Expansive 6.7-inch Super Retina XDR display with Dynamic Island and all-day battery.", image: "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&q=80&w=800" },
    { name: "iPhone 14 Pro Max", price: 1450000, description: "6.7-inch ProMotion OLED display with 48MP main sensor and crash detection.", image: "https://images.unsplash.com/photo-1696446702183-cbd13d78e1e7?auto=format&fit=crop&q=80&w=800" },
    { name: "Samsung Galaxy S24+", price: 1380000, description: "6.7-inch QHD+ AMOLED display with Galaxy AI and 4,900mAh fast-charging battery.", image: "https://images.unsplash.com/photo-1707230560201-90089e7a7065?auto=format&fit=crop&q=80&w=800" },
    { name: "Samsung Galaxy Z Fold 5", price: 2150000, description: "Pocketable productivity powerhouse with 7.6-inch foldable Dynamic AMOLED 2X.", image: "https://images.unsplash.com/photo-1707230560201-90089e7a7065?auto=format&fit=crop&q=80&w=800" },
    { name: "Samsung Galaxy Z Flip 5", price: 1290000, description: "Iconic compact clamshell design with a large 3.4-inch Flex Window cover screen.", image: "https://images.unsplash.com/photo-1707230560201-90089e7a7065?auto=format&fit=crop&q=80&w=800" },
    { name: "Google Pixel 8", price: 960000, description: "Google Tensor G3 performance with 7 years of OS updates and Magic Editor.", image: "https://images.unsplash.com/photo-1696426571060-6e4695034685?auto=format&fit=crop&q=80&w=800" },
    { name: "Google Pixel 8a", price: 720000, description: "Vibrant 120Hz Actua display paired with flagship Pixel photography features.", image: "https://images.unsplash.com/photo-1696426571060-6e4695034685?auto=format&fit=crop&q=80&w=800" },
    { name: "OnePlus 12R", price: 780000, description: "100W SuperVOOC ultra-fast charging and flagship Snapdragon speed.", image: "https://images.unsplash.com/photo-1710150937667-270889211c00?auto=format&fit=crop&q=80&w=800" },
    { name: "Xiaomi 14 Pro", price: 1180000, description: "Leica Summilux variable aperture optics with HyperOS and ceramic finish.", image: "https://images.unsplash.com/photo-1710150937667-270889211c00?auto=format&fit=crop&q=80&w=800" },
    { name: "Sony Xperia 1 V", price: 1490000, description: "4K HDR OLED 21:9 cinema screen with Exmor T low-light Alpha camera tech.", image: "https://images.unsplash.com/photo-1696426571060-6e4695034685?auto=format&fit=crop&q=80&w=800" },
    { name: "Nothing Phone (2)", price: 820000, description: "Signature transparent Glyph Interface with clean OS and crisp dual 50MP cameras.", image: "https://images.unsplash.com/photo-1710150937667-270889211c00?auto=format&fit=crop&q=80&w=800" },
    { name: "Motorola Edge 50 Ultra", price: 990000, description: "Curved 144Hz pOLED display, vegan leather finish, and 125W TurboPower.", image: "https://images.unsplash.com/photo-1696426571060-6e4695034685?auto=format&fit=crop&q=80&w=800" },
    { name: "ASUS ROG Phone 8", price: 1350000, description: "165Hz AMOLED gaming flagship with AirTriggers and vapor-chamber cooling.", image: "https://images.unsplash.com/photo-1710150937667-270889211c00?auto=format&fit=crop&q=80&w=800" },
    { name: "Honor Magic6 Pro", price: 1280000, description: "Falcon camera system with silicon-carbon 5,600mAh high-density battery.", image: "https://images.unsplash.com/photo-1707230560201-90089e7a7065?auto=format&fit=crop&q=80&w=800" }
  ],
  "Electronics: Laptops": [
    { name: "MacBook Air 15-inch M3", price: 1950000, description: "Ultra-thin fanless 15-inch Liquid Retina laptop powered by Apple M3 silicon.", image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=800" },
    { name: "MacBook Air 13-inch M3", price: 1650000, description: "Portable everyday powerhouse with 18-hour battery life and MagSafe 3.", image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=800" },
    { name: "MacBook Pro 16 M3 Max", price: 4200000, description: "Workstation-class performance with 16-inch XDR display for 3D and 8K editing.", image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=800" },
    { name: "Dell XPS 15 OLED", price: 2450000, description: "CNC-machined aluminum creator laptop with 3.5K InfinityEdge OLED touchscreen.", image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800" },
    { name: "HP EliteBook 840 G10", price: 1580000, description: "Enterprise-grade aluminum ultrabook with hardware security and long battery.", image: "https://images.unsplash.com/photo-1544006659-f0b21f04cb1d?auto=format&fit=crop&q=80&w=800" },
    { name: "Lenovo ThinkPad X1 Carbon", price: 2250000, description: "Featherweight carbon-fiber business flagship with legendary tactile keyboard.", image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800" },
    { name: "Lenovo Yoga 9i 2-in-1", price: 2050000, description: "360-degree convertible with rotating Bowers & Wilkins soundbar hinge.", image: "https://images.unsplash.com/photo-1544006659-f0b21f04cb1d?auto=format&fit=crop&q=80&w=800" },
    { name: "ASUS Zenbook 14 OLED", price: 1480000, description: "Slim 1.2kg ultrabook with vibrant 2.8K OLED panel and Intel Core Ultra.", image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800" },
    { name: "Acer Swift Go 14", price: 1190000, description: "Thin and light student & pro laptop with crisp QHD webcam and dual USB4.", image: "https://images.unsplash.com/photo-1544006659-f0b21f04cb1d?auto=format&fit=crop&q=80&w=800" },
    { name: "Surface Laptop Studio 2", price: 2650000, description: "Pull-forward woven hinge creator canvas with RTX graphics and haptic trackpad.", image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800" },
    { name: "Razer Blade 14", price: 2850000, description: "Anodized CNC unibody compact gaming rig with 240Hz QHD+ display.", image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800" },
    { name: "MSI Stealth 14 AI", price: 2150000, description: "Magnesium-aluminum alloy portable studio laptop built for AI workflows.", image: "https://images.unsplash.com/photo-1544006659-f0b21f04cb1d?auto=format&fit=crop&q=80&w=800" },
    { name: "LG Gram 16 Pro", price: 1980000, description: "Remarkably light 16-inch productivity laptop weighing under 1.2 kilograms.", image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=800" },
    { name: "Samsung Galaxy Book4 Ultra", price: 2780000, description: "Dynamic AMOLED 2X touch display seamlessly synced with Galaxy ecosystem.", image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=800" },
    { name: "Framework Laptop 13", price: 1520000, description: "Modular, repairable aluminum ultrabook with swappable expansion cards.", image: "https://images.unsplash.com/photo-1544006659-f0b21f04cb1d?auto=format&fit=crop&q=80&w=800" }
  ],
  "Electronics: Audio": [
    { name: "Apple AirPods Max", price: 780000, description: "High-fidelity over-ear headphones with anodized aluminum cups and spatial audio.", image: "https://images.unsplash.com/photo-1613040809024-b4ef7ba99bc3?auto=format&fit=crop&q=80&w=800" },
    { name: "Sony WF-1000XM5 Earbuds", price: 385000, description: "Compact flagship noise-canceling wireless earbuds with LDAC hi-res audio.", image: "https://images.unsplash.com/photo-1588423770574-91993ca06f42?auto=format&fit=crop&q=80&w=800" },
    { name: "Bose QuietComfort Earbuds II", price: 350000, description: "CustomTune acoustic calibration for personalized active noise cancellation.", image: "https://images.unsplash.com/photo-1588423770574-91993ca06f42?auto=format&fit=crop&q=80&w=800" },
    { name: "Sonos Era 100 Speaker", price: 360000, description: "Dual-angled tweeters and custom midwoofer delivering room-filling stereo sound.", image: "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800" },
    { name: "Marshall Stanmore III", price: 540000, description: "Iconic vintage amp styling paired with wide Bluetooth 5.2 home audio.", image: "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800" },
    { name: "Marshall Emberton II", price: 245000, description: "IP67 waterproof portable speaker offering 30+ hours of 360-degree True Stereophonic.", image: "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800" },
    { name: "Bang & Olufsen Beoplay EX", price: 520000, description: "Glass-touch luxury earbuds with adaptive ANC and custom 9.2mm drivers.", image: "https://images.unsplash.com/photo-1588423770574-91993ca06f42?auto=format&fit=crop&q=80&w=800" },
    { name: "Bowers & Wilkins Px7 S2e", price: 560000, description: "24-bit DSP audiophile wireless headphones tuned for natural studio clarity.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800" },
    { name: "JBL Charge 5 Portable", price: 215000, description: "Rugged party speaker with built-in powerbank and deep dual passive radiators.", image: "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800" },
    { name: "Beats Studio Pro", price: 420000, description: "USB-C lossless audio wired support with dynamic head-tracked spatial sound.", image: "https://images.unsplash.com/photo-1613040809024-b4ef7ba99bc3?auto=format&fit=crop&q=80&w=800" },
    { name: "Shure MV7 Podcast Mic", price: 340000, description: "Hybrid USB/XLR dynamic broadcast microphone with Voice Isolation technology.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800" },
    { name: "Blue Yeti X USB Mic", price: 225000, description: "Four-capsule condenser array with smart LED metering for studio streaming.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800" },
    { name: "Audio-Technica ATH-M50xBT2", price: 295000, description: "Legendary M50x studio monitor sound profile freed from cables for 50 hours.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800" },
    { name: "KEF LSX II Wireless Pair", price: 1650000, description: "Compact hi-fi Uni-Q bookshelf speakers with AirPlay 2, Tidal, and HDMI ARC.", image: "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800" },
    { name: "Harman Kardon Onyx Studio 8", price: 390000, description: "Sculptural anodized handle speaker that auto-calibrates acoustics to any room.", image: "https://images.unsplash.com/photo-1612444530582-fc66183b16f7?auto=format&fit=crop&q=80&w=800" }
  ],
  "Electronics: Accessories": [
    { name: "Apple Watch Ultra 2", price: 1180000, description: "49mm aerospace titanium adventure watch with 3000-nit sapphire display.", image: "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800" },
    { name: "Garmin Fenix 7 Pro", price: 1050000, description: "Solar-charging multisport GPS watch with built-in LED flashlight and maps.", image: "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800" },
    { name: "Logitech MX Keys S Keyboard", price: 175000, description: "Low-profile smart illuminated keyboard with multi-device Flow switching.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "Keychron Q1 Pro Mechanical", price: 290000, description: "Full CNC aluminum gasket-mounted wireless custom mechanical keyboard.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "Apple Magic Trackpad", price: 195000, description: "Edge-to-edge glass Force Touch trackpad with full Multi-Touch gesture support.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "Anker Prime 250W Charger", price: 165000, description: "Six-port GaN desktop power station with smart LCD wattage display.", image: "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800" },
    { name: "Belkin 3-in-1 MagSafe Stand", price: 210000, description: "Architectural weighted Qi2 stand fast-charging iPhone, Watch, and AirPods.", image: "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800" },
    { name: "Samsung T9 2TB Portable SSD", price: 320000, description: "USB 3.2 Gen 2x2 external SSD delivering up to 2,000MB/s sustained transfers.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "SanDisk Extreme Pro 1TB SSD", price: 215000, description: "IP65 water- and dust-resistant forged aluminum pocket NVMe drive.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "CalDigit TS4 Thunderbolt Dock", price: 540000, description: "18-port Thunderbolt 4 studio hub with 98W host charging and 2.5Gb Ethernet.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "Sony DualSense Edge Controller", price: 295000, description: "Pro customizable PlayStation controller with swappable stick modules and paddles.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "Elgato Stream Deck MK.2", price: 230000, description: "15 customizable LCD studio keys to trigger instant production workflows.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "Nomad Base One Max", price: 220000, description: "Solid metal and glass weighted MagSafe charger crafted for executive desks.", image: "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800" },
    { name: "Twelve South BookArc Stand", price: 95000, description: "Sculpted vertical aluminum dock freeing desk space in closed-clamshell mode.", image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=800" },
    { name: "UGREEN Nexode 100W GaN Hub", price: 115000, description: "Compact 4-port USB-C wall adapter powering two laptops simultaneously.", image: "https://images.unsplash.com/photo-1546868871-70ca4844567c?auto=format&fit=crop&q=80&w=800" }
  ],
  "Footwear: Male": [
    { name: "Nike Dunk Low Retro", price: 165000, description: "Classic 80s basketball silhouette crafted with crisp leather overlays.", image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800" },
    { name: "Adidas Samba OG", price: 145000, description: "Timeless indoor pitch trainer with suede T-toe and gum rubber cupsole.", image: "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&q=80&w=800" },
    { name: "New Balance 990v6", price: 285000, description: "Made-in-USA craftsmanship combining FuelCell foam and breathable pigskin suede.", image: "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&q=80&w=800" },
    { name: "Jordan 1 Retro High OG", price: 275000, description: "Heritage high-top court icon crafted in full-grain leather with Air cushioning.", image: "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&q=80&w=800" },
    { name: "Converse Weapon Mid", price: 140000, description: "Archive 1986 court leather sneaker revived with modern CX foam comfort.", image: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&q=80&w=800" },
    { name: "Reebok Club C 85", price: 125000, description: "Clean vintage tennis leather low-top with soft terry lining and gum sole.", image: "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&q=80&w=800" },
    { name: "Asics Gel-Kayano 14", price: 225000, description: "Late-2000s metallic mesh runner engineered with dual GEL heel cushioning.", image: "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&q=80&w=800" },
    { name: "Salomon XT-6 Trail", price: 260000, description: "Technical alpine distance sneaker with Quicklace system and Mud Contagrip.", image: "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&q=80&w=800" },
    { name: "Dr. Martens Adrian Loafer", price: 215000, description: "Polished smooth leather tassel loafer anchored by Goodyear-welted air sole.", image: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800" },
    { name: "Cole Haan GrandPro Sneaker", price: 175000, description: "Tailored Italian leather dress sneaker weighing less than 9 ounces.", image: "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&q=80&w=800" },
    { name: "Allen Edmonds Park Oxford", price: 390000, description: "Bench-made calfskin cap-toe dress oxford built on a recraftable cork sole.", image: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800" },
    { name: "Birkenstock Boston Clog", price: 190000, description: "Oiled nubuck suede mule contoured around Birkenstock's anatomical cork footbed.", image: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800" }
  ],
  "Footwear: Female": [
    { name: "Nike Air Force 1 '07", price: 155000, description: "Crisp tumbled leather lifestyle staple with concealed Nike Air cushioning.", image: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800" },
    { name: "Adidas Gazelle Bold", price: 165000, description: "Three-layer stacked platform gum sole elevating the vintage suede Gazelle.", image: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800" },
    { name: "New Balance 327 Heritage", price: 150000, description: "70s-inspired flared wedge midsole with oversized N leather branding.", image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800" },
    { name: "Puma Palermo Suede", price: 135000, description: "European terrace classic in soft pastel suede with signature gold foil tag.", image: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800" },
    { name: "Veja Campo Leather", price: 195000, description: "Chrome-free full-grain leather court sneaker backed by wild Amazonian rubber.", image: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800" },
    { name: "UGG Tasman Slipper", price: 160000, description: "Cozy suede slip-on braided with embroidered collar and plush sheepskin lining.", image: "https://images.unsplash.com/photo-1562273103-919a666d5a77?auto=format&fit=crop&q=80&w=800" },
    { name: "Tory Burch Miller Sandal", price: 245000, description: "Supple vegetable-tanned leather thong sandal with iconic laser-cut medallion.", image: "https://images.unsplash.com/photo-1562273103-919a666d5a77?auto=format&fit=crop&q=80&w=800" },
    { name: "Sam Edelman Hazel Pump", price: 145000, description: "Architectural pointed-toe leather stiletto with cushioned comfort footbed.", image: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&q=80&w=800" },
    { name: "Stuart Weitzman Reserve Boot", price: 520000, description: "Signature over-the-knee calfskin and stretch suede boot with low block heel.", image: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800" },
    { name: "Jimmy Choo Romy Classic Heel", price: 590000, description: "Hand-lasted Italian silk-suede pump sculpted to an elegant 85mm stiletto.", image: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&q=80&w=800" },
    { name: "Chloe Woody Flat Mule", price: 380000, description: "Crisp canvas logo ribbon straps over topstitched calfskin square-toe sole.", image: "https://images.unsplash.com/photo-1562273103-919a666d5a77?auto=format&fit=crop&q=80&w=800" },
    { name: "Timberland Cortina Valley Boot", price: 215000, description: "Waterproof full-grain Chelsea boot with GreenStride bio-foam lug sole.", image: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&q=80&w=800" }
  ],
  "Furniture: Living Room": [
    { name: "Boucle Curved Accent Chair", price: 340000, description: "Sculpted ivory shearling-boucle barrel armchair set on walnut plinth base.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Walnut Credenza Media Console", price: 480000, description: "72-inch mid-century walnut media unit with slatted sliding acoustic doors.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Travertine Nesting Side Tables", price: 265000, description: "Two staggered Italian honed travertine drum side tables for living lounges.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Linen Deep-Seat Loveseat", price: 690000, description: "Relaxed Belgian flax linen 2-seater with down-wrapped cushions and oak feet.", image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Tufted Leather Chesterfield Sofa", price: 1450000, description: "Full-aniline cognac leather 3-seater hand-tufted over kiln-dried hardwood.", image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Woven Rattan Lounge Chair", price: 245000, description: "Handwoven cane backrest and teakwood frame designed for airy sunrooms.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Brass & Smoked Glass Console", price: 310000, description: "Slim entryway console balancing brushed antique brass and smoked tempered glass.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Fluted Oak Bookcase Cabinet", price: 430000, description: "Architectural tall display shelving with fluted lower cabinet doors.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Plush Wool Area Rug (8x10)", price: 295000, description: "Hand-loomed New Zealand wool geometric area rug in warm ivory oatmeal.", image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Architectural Arc Floor Lamp", price: 185000, description: "Sweeping brushed steel floor lamp anchored by a honed Carrara marble block.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Modular Boucle Ottoman Cube", price: 165000, description: "Versatile plush footrest or extra cocktail seating upholstered in cream boucle.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Mid-Century Walnut Sideboard", price: 540000, description: "Four-drawer, double-door credenza with soft-close brass hardware.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Sculpted Ceramic Table Lamp", price: 115000, description: "Matte stoneware ribbed lamp base topped with tailored Belgian linen drum shade.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Velvet Storage Bench", price: 210000, description: "Channel-tufted olive velvet lift-top bench offering concealed throw storage.", image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Floating Oak Wall Shelf Set", price: 95000, description: "Set of three concealed-bracket solid white oak ledges for art and books.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" }
  ],
  "Furniture: Dining Room": [
    { name: "Extendable Walnut Dining Table", price: 890000, description: "Butterfly-leaf solid American walnut table expanding smoothly from 6 to 10 seats.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Round Pedestal Marble Table", price: 720000, description: "48-inch bevelled Carrara marble tabletop resting on fluted oak pedestal.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Wishbone Oak Dining Chair Pair", price: 245000, description: "Steam-bent solid oak armchairs hand-woven with natural Danish paper cord.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Velvet Dining Chair Pair", price: 215000, description: "Curved wraparound dining chairs upholstered in stain-resistant moss velvet.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Solid Ash Dining Bench", price: 195000, description: "Clean-lined 60-inch solid ash bench tucking neatly under dining tables.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Glass Top Chrome Bar Table", price: 285000, description: "Counter-height tempered glass bistro table with polished steel base.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Oak Counter Stools Pair", price: 185000, description: "Saddle-contoured solid oak seats with matte black steel footrest rungs.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Wine & Glassware Hutch", price: 640000, description: "Glass-front display cabinet with 18-bottle rack and stemware hangers.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Mid-Century Buffet Server", price: 520000, description: "Spacious oak sideboard engineered for formal dinnerware and linen storage.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Marble Brass Serving Cart", price: 235000, description: "Two-tier rolling bar cart featuring honed marble shelves and locking casters.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Boucle Counter Stools Pair", price: 210000, description: "Cushioned cream boucle island stools with slim powder-coated legs.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Farmhouse Trestle 8-Seater", price: 820000, description: "Reclaimed white oak plank table built for family gatherings and feasts.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Brass Linear Chandelier", price: 295000, description: "Six-globe opal glass suspension light in warm aged brass finish.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Terrazzo Cafe Bistro Table", price: 245000, description: "Weather-sealed speckled terrazzo top suited for breakfast nooks or patios.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Leather Cantilever Dining Chair", price: 175000, description: "Spring-frame brushed chrome dining chair slung in saddle brown leather.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Cane-Back Bistro Chair Pair", price: 225000, description: "French cafe-inspired rattan cane backs paired with padded linen cushions.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Oak Drinks Bar Cabinet", price: 580000, description: "Flip-out prep shelf, mirrored interior, and wine bottle cubbies in white oak.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Marble Turntable Centerpiece", price: 85000, description: "Heavy 18-inch rotating natural marble Lazy Susan with smooth ball bearings.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" }
  ],
  "Furniture: Office": [
    { name: "Executive Leather Task Chair", price: 420000, description: "Top-grain leather high-back executive swivel chair with synchro-tilt tension.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Solid Walnut Executive Desk", price: 680000, description: "70-inch walnut desk with concealed power grommets and soft-close drawers.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "L-Shaped Corner Workstation", price: 540000, description: "Expansive corner studio desk engineered for multi-monitor setups.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Dual Monitor Ergonomic Arm", price: 115000, description: "Gas-spring articulated aluminum VESA mount supporting two 34-inch displays.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Acoustic Felt Desk Divider", price: 68000, description: "Sound-absorbing recycled PET privacy panel clipping cleanly onto desktops.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Under-Desk Rolling Credenza", price: 165000, description: "Locking 3-drawer mobile pedestal crafted in matte charcoal powder-coated steel.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Draftsman Standing Stool", price: 145000, description: "Active perching swivel stool with adjustable foot ring for standing desks.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Modular Printer Stand", price: 120000, description: "Two-tier steel & oak supply cart supporting heavy laser printers and paper.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Bamboo Monitor Riser Shelf", price: 75000, description: "Dual-monitor solid walnut & cork desk shelf elevating posture and storage.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Leather Conference Room Chair", price: 295000, description: "Ribbed mid-back architectural meeting chair on polished five-star casters.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Glass Whiteboard Wall Panel", price: 135000, description: "Magnetic tempered frosted-glass dry-erase board with hidden aluminum mount.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Steel Locker Storage Tower", price: 245000, description: "Ventilated full-height office locker cabinet with adjustable internal shelves.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Minimalist Metal Task Lamp", price: 89000, description: "Architect cantilever LED desk lamp with stepless dimming and warm temperature.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Cable Management Spine Kit", price: 45000, description: "Under-desk steel cord tray and articulated vertebra channel for clean wiring.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Compact Study Writing Desk", price: 240000, description: "44-inch slim Scandinavian oak desk sized neatly for apartment corners.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Ergonomic Footrest Rocker", price: 58000, description: "Textured beechwood rocking footrest relieving lower-back pressure while working.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" }
  ],
  "Furniture: Bedroom": [
    { name: "Upholstered Wingback Bed", price: 620000, description: "Tailored oatmeal linen wingback headboard with quiet solid pine slat deck.", image: "https://images.unsplash.com/photo-1505693419148-403bb22b9f11?auto=format&fit=crop&q=80&w=800" },
    { name: "Fluted Oak 6-Drawer Dresser", price: 495000, description: "Wide solid white oak chest featuring fluted drawer fronts and brass pulls.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Floating Bedside Nightstands Pair", price: 215000, description: "Wall-mounted walnut bedside drawers keeping bedroom floors airy and clean.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Solid Walnut Canopy Bed", price: 880000, description: "Statement four-poster minimalist walnut frame crafted with mortise joinery.", image: "https://images.unsplash.com/photo-1505693419148-403bb22b9f11?auto=format&fit=crop&q=80&w=800" },
    { name: "Pillow-Top Hybrid Mattress", price: 580000, description: "Individually wrapped zoned pocket coils topped with cooling gel memory foam.", image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&q=80&w=800" },
    { name: "Linen Tufted Storage Bench", price: 195000, description: "End-of-bed Belgian linen bench opening to store spare duvets and pillows.", image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Full-Length Brass Arch Mirror", price: 185000, description: "71-inch freestanding arched dressing mirror trimmed in brushed warm brass.", image: "https://images.unsplash.com/photo-1505693419148-403bb22b9f11?auto=format&fit=crop&q=80&w=800" },
    { name: "Cedar-Lined Blanket Chest", price: 265000, description: "Aromatic red-cedar lined hardwood trunk preserving heirloom textiles.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Velvet Dressing Ottoman", price: 125000, description: "Low pleated vanity stool wrapped in soft blush velvet with brass base ring.", image: "https://images.unsplash.com/photo-1598191383441-7365cbd22c38?auto=format&fit=crop&q=80&w=800" },
    { name: "Rattan Wardrobe Armoire", price: 640000, description: "Double-door woven cane wardrobe housing full hanging rail and twin drawers.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Ergonomic Latex Pillow Set", price: 95000, description: "Pair of ventilated natural Talalay latex pillows with organic cotton covers.", image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&q=80&w=800" },
    { name: "Egyptian Cotton 600TC Set", price: 145000, description: "Sateen-weave long-staple Egyptian cotton flat, fitted sheet, and pillowcases.", image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&q=80&w=800" },
    { name: "Upholstered Reading Headboard", price: 275000, description: "Cushioned channel-stitched headboard mounting securely to standard frames.", image: "https://images.unsplash.com/photo-1505693419148-403bb22b9f11?auto=format&fit=crop&q=80&w=800" },
    { name: "3-Drawer Vanity Table", price: 320000, description: "Sleek dressing desk featuring felt-lined jewelry dividers and oak legs.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Weighted Cooling Blanket", price: 85000, description: "15lb breathable eucalyptus-lyocell quilt woven for deep restorative sleep.", image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&q=80&w=800" },
    { name: "Scandi Pine Slatted Bed Frame", price: 390000, description: "Low-profile minimalist platform frame finished in clear matte Danish wax.", image: "https://images.unsplash.com/photo-1505693419148-403bb22b9f11?auto=format&fit=crop&q=80&w=800" },
    { name: "Minimalist Linen Nightstand", price: 165000, description: "Compact single-drawer bedside table wrapped in textured charcoal linen.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" },
    { name: "Walk-In Closet Valet Stand", price: 110000, description: "Walnut & brushed steel suit hanger stand with leather accessory tray.", image: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&q=80&w=800" }
  ],
  "Clothes: Male": [
    { name: "Merino Wool Crewneck Sweater", price: 68000, description: "Fine 19.5-micron Italian merino knit sweater regulated for year-round wear.", image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800" },
    { name: "Tailored Wool Suit Trousers", price: 72000, description: "Crease-resistant Super 110s wool trousers with clean tapered leg.", image: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&q=80&w=800" },
    { name: "Cashmere Quarter-Zip Pullover", price: 135000, description: "Double-ply Mongolian cashmere quarter-zip layered easily over Oxford shirts.", image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800" },
    { name: "Selvedge Raw Denim Jeans", price: 78000, description: "14oz Japanese shuttle-loom indigo selvedge jeans that mold naturally over time.", image: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&q=80&w=800" },
    { name: "Pima Cotton Polo Shirt", price: 32000, description: "Breathable Peruvian Pima pique polo finished with mother-of-pearl buttons.", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800" },
    { name: "Quilted Field Overshirt", price: 82000, description: "Water-repellent nylon diamond-quilted shacket warmed with lightweight fill.", image: "https://images.unsplash.com/photo-1576905341939-4028f60ae357?auto=format&fit=crop&q=80&w=800" },
    { name: "Herringbone Sport Blazer", price: 145000, description: "Unstructured textured wool-silk herringbone jacket with horn buttons.", image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800" },
    { name: "Heavyweight Terry Hoodie", price: 48000, description: "480gsm loopback organic cotton pullover hoodie with structured double hood.", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800" },
    { name: "Tailored Poplin Dress Shirt", price: 52000, description: "Crisp two-ply Egyptian cotton evening shirt with spread collar and French cuffs.", image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&q=80&w=800" },
    { name: "Ripstop Utility Cargo Shorts", price: 34000, description: "7-inch tailored ripstop cotton shorts with concealed zip travel pockets.", image: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&q=80&w=800" },
    { name: "Waxed Harrington Jacket", price: 115000, description: "British weather-resistant waxed cotton blouson lined in brushed tartan.", image: "https://images.unsplash.com/photo-1576905341939-4028f60ae357?auto=format&fit=crop&q=80&w=800" },
    { name: "Ribbed Henley Long Sleeve", price: 29000, description: "Soft slub-cotton three-button henley tailored for effortless weekend layering.", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800" }
  ],
  "Clothes: Female": [
    { name: "Tailored Linen Wide Trousers", price: 62000, description: "High-waisted pleated European flax linen trousers with fluid drape.", image: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&q=80&w=800" },
    { name: "Satin Slip Midi Dress", price: 78000, description: "Bias-cut mulberry silk-satin midi dress skimming smoothly with cowl neckline.", image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&q=80&w=800" },
    { name: "Merino Ribbed Turtleneck", price: 54000, description: "Second-skin extra-fine merino knit turtleneck transitioning from desk to dinner.", image: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800" },
    { name: "Double-Breasted Trench Coat", price: 145000, description: "Water-repellent cotton gabardine heritage trench belted at the waist.", image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800" },
    { name: "Pleated Georgette Skirt", price: 52000, description: "Sunburst micro-pleated chiffon midi skirt moving effortlessly with every step.", image: "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&q=80&w=800" },
    { name: "Structured Crepe Jumpsuit", price: 88000, description: "Tailored sleeveless crepe wide-leg jumpsuit with sculpted waist belt.", image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&q=80&w=800" },
    { name: "Cashmere Wrap Cardigan", price: 112000, description: "Featherlight ribbed cashmere wrap sweater tying delicately at the hip.", image: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800" },
    { name: "High-Rise Vintage Jeans", price: 58000, description: "Rigid 100% organic cotton straight-leg denim in sun-faded heritage indigo.", image: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&q=80&w=800" },
    { name: "Silk Camisole Top", price: 42000, description: "Double-lined matte silk crepe-de-chine camisole with adjustable rouleau straps.", image: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800" },
    { name: "Boucle Cropped Tweed Jacket", price: 98000, description: "Collarless textured cotton-boucle Parisian jacket trimmed with braided braid.", image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800" },
    { name: "Ribbed Knit Midi Dress", price: 66000, description: "Sculpting viscose-nylon ribbed sweater dress with subtle side slit.", image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&q=80&w=800" },
    { name: "Cotton Poplin Shirt Dress", price: 64000, description: "Crisp A-line organic poplin midi shirt dress with voluminous blouson sleeves.", image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&q=80&w=800" }
  ],
  "Specialty Cold Drinks": [
    { name: "Cold Brew Oat Tonic", price: 13500, description: "Single-origin cold brew floated over citrus botanical tonic and oat cream.", image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=800" },
    { name: "Mango Yuzu Fizz", price: 12500, description: "Alphonso mango nectar brightened with Japanese yuzu citrus and sparkling soda.", image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800" },
    { name: "Iced Dirty Chai Latte", price: 13500, description: "Spiced masala chai over chilled milk crowned with a double espresso shot.", image: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800" },
    { name: "Salted Caramel Cold Foam", price: 14500, description: "Smooth cold brew topped with thick whipped salted caramel sweet cream foam.", image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&q=80&w=800" },
    { name: "Lychee Rose Cooler", price: 12000, description: "Fragrant Damascus rosewater shaken with sweet lychee nectar and crushed ice.", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=800" },
    { name: "Brown Sugar Boba Milk Tea", price: 15000, description: "Warm caramelized tapioca pearls swirled into chilled Assam milk tea.", image: "https://images.unsplash.com/photo-1536281140500-77814e0c5fb5?auto=format&fit=crop&q=80&w=800" },
    { name: "Coconut Pineapple Fresca", price: 11500, description: "Crisp young coconut water shaken with fresh pineapple and lime zest.", image: "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&q=80&w=800" },
    { name: "Lavender Lemonade Spritz", price: 11800, description: "Butterfly-pea botanical lavender syrup swirled into fresh sparkling lemonade.", image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800" }
  ]
};

for (const [deptName, extraItems] of Object.entries(EXTRA_PRODUCTS_BY_CATEGORY)) {
  if (!REAL_PRODUCTS[deptName]) {
    REAL_PRODUCTS[deptName] = [];
  }
  const existingNames = new Set(REAL_PRODUCTS[deptName].map((p: any) => String(p.name).toLowerCase()));
  for (const item of extraItems) {
    if (!existingNames.has(item.name.toLowerCase())) {
      REAL_PRODUCTS[deptName].push(item);
      existingNames.add(item.name.toLowerCase());
    }
  }
}

const DB_URL = process.env.DB_URL || process.env.DATABASE_URL || '';
if (!DB_URL) {
  console.warn('[SECURITY/DB] DB_URL is not set in environment variables. Running in fallback mode until configured.');
}
const rawSql = DB_URL ? neon(DB_URL) : null;
const sql: any = (strings: TemplateStringsArray, ...values: any[]) => {
  if (!rawSql) {
    return Promise.reject(new Error('Database connection is not configured (DB_URL missing).'));
  }
  return rawSql(strings, ...values);
};

// Validation & Spam Protection Helpers
const TYPO_EMAIL_DOMAINS = new Set([
  'gmial.com', 'gmai.com', 'gamil.com', 'gnail.com', 'gmail.co', 'gmail.cm',
  'yaho.com', 'yahooo.com', 'yhaoo.com', 'hotmal.com', 'hotmai.com',
  'outlok.com', 'outloo.com', 'iclod.com', 'icoud.com'
]);

const isValidEmail = (email: unknown): email is string => {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(trimmed)) return false;
  const domain = trimmed.split('@')[1];
  if (TYPO_EMAIL_DOMAINS.has(domain)) return false;
  return true;
};

const hasSpamTrapTriggered = (body: any): boolean => {
  if (!body || typeof body !== 'object') return false;
  return Boolean(
    (typeof body.website === 'string' && body.website.trim().length > 0) ||
    (typeof body._hp === 'string' && body._hp.trim().length > 0)
  );
};

const parseCookies = (cookieHeader?: string): Record<string, string> => {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce((acc: Record<string, string>, part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      acc[k] = v;
    }
    return acc;
  }, {});
};

// Sliding-window Rate Limiter
const rateLimitStore = new Map<string, number[]>();
const createRateLimiter = (windowMs: number, maxRequests: number, prefix: string) => {
  return (req: any, res: any, next: any) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const key = `${prefix}:${ip}`;
    const now = Date.now();
    const timestamps = (rateLimitStore.get(key) || []).filter(ts => now - ts < windowMs);
    if (timestamps.length >= maxRequests) {
      recordAlert('warning', 'rate_limit', `Rate limit exceeded on ${prefix}`, { ip });
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    timestamps.push(now);
    rateLimitStore.set(key, timestamps);
    next();
  };
};

// Monitoring & Alerting Agent
interface MonitoringAlert {
  id: string;
  level: 'info' | 'warning' | 'critical';
  category: string;
  message: string;
  timestamp: string;
  resolved: boolean;
  details?: any;
}

const alertsBuffer: MonitoringAlert[] = [];
const monitoringMetrics = {
  startedAt: Date.now(),
  totalRequests: 0,
  error5xxCount: 0,
  authFailureCount: 0,
  lastDbCheckAt: null as string | null,
  lastDbLatencyMs: null as number | null,
  dbStatus: 'unknown' as 'ok' | 'degraded' | 'error' | 'unknown',
};
const authFailureTimestampsByIp = new Map<string, number[]>();

const isSafeWebhookUrl = (rawUrl: string): boolean => {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '169.254.169.254' || h.startsWith('10.') || h.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

function recordAlert(level: 'info' | 'warning' | 'critical', category: string, message: string, details?: any) {
  const alert: MonitoringAlert = {
    id: crypto.randomBytes(8).toString('hex'),
    level,
    category,
    message,
    timestamp: new Date().toISOString(),
    resolved: false,
    details,
  };
  alertsBuffer.unshift(alert);
  if (alertsBuffer.length > 100) alertsBuffer.pop();
  console[level === 'critical' ? 'error' : 'warn'](`[MONITORING][${level.toUpperCase()}][${category}] ${message}`, details || '');
  if (io) {
    io.to('admin_room').emit('monitoringAlert', alert);
  }
  const webhookUrl = process.env.ALERT_WEBHOOK_URL;
  if (webhookUrl && isSafeWebhookUrl(webhookUrl) && (level === 'critical' || level === 'warning')) {
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(alert),
    }).catch((err) => console.error('Failed to send alert webhook:', err));
  }
  return alert;
}

// Helper to generate random traceable order number
const generateOrderNumber = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid confusing characters like O, 0, I, 1
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ZN-${result}`;
};

// Fallback catalog mirrors full REAL_PRODUCTS (20+ items per category) when DB is unavailable
const MOCK_PRODUCTS = Object.entries(REAL_PRODUCTS).flatMap(([department, items], deptIdx) =>
  items.map((item, itemIdx) => ({
    id: String(deptIdx * 100 + itemIdx + 1),
    name: item.name,
    price: item.price,
    originalPrice: item.original_price,
    discountPercentage: item.discount_percentage,
    image: item.image,
    department,
    stock: 100,
    description: item.description,
    options: item.options,
    optionPriceModifiers: item.optionPriceModifiers,
    colorImages: item.color_images,
  }))
);

const MOCK_DEPARTMENTS = [
  "All",
  ...Object.keys(REAL_PRODUCTS).sort()
];

const getAllowedOrigins = (reqHost?: string): Set<string> => {
  const allowed = new Set<string>();
  if (APP_URL) {
    try { allowed.add(new URL(APP_URL).origin); } catch {}
  }
  if (process.env.VERCEL_URL) {
    allowed.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean).forEach(o => {
      try { allowed.add(new URL(o).origin); } catch {}
    });
  }
  if (reqHost) {
    allowed.add(`https://${reqHost}`);
    if (reqHost.startsWith('localhost') || reqHost.startsWith('127.0.0.1') || process.env.NODE_ENV !== 'production') {
      allowed.add(`http://${reqHost}`);
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }
  return allowed;
};

const app = express();
app.set('trust proxy', 1);
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const allowed = getAllowedOrigins();
      if (allowed.has(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        return callback(null, true);
      }
      // Allow same-deployment cloud origin when APP_URL is unset
      try {
        const u = new URL(origin);
        if (u.protocol === 'https:' && (u.hostname.endsWith('.run.app') || u.hostname.endsWith('.vercel.app'))) {
          return callback(null, true);
        }
      } catch {}
      return callback(new Error('Origin not allowed by Socket.IO CORS'), false);
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  }
});
const PORT = 3000;

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || (typeof socket.handshake.headers.authorization === 'string' ? socket.handshake.headers.authorization.split(' ')[1] : undefined);
  if (token && token !== 'null' && token !== 'undefined') {
    try {
      const decoded: any = jwt.verify(token, JWT_SECRET);
      socket.data.user = decoded;
    } catch {
      // Invalid token stays unauthenticated for public catalog updates only
    }
  }
  next();
});

io.on('connection', (socket) => {
  const user = socket.data.user;
  if (user?.id) {
    socket.join(`user_${user.id}`);
    if (STAFF_ROLES.includes(user.role)) {
      socket.join('admin_room');
    }
  }
  socket.on('disconnect', () => {
    // Disconnected
  });
});

  // Make io available to routes
  app.set('io', io);

  // Force HTTPS in production behind reverse proxy
  app.use((req, res, next) => {
    const proto = req.headers['x-forwarded-proto'];
    const host = req.headers.host || '';
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    if ((process.env.NODE_ENV === 'production' || process.env.VERCEL) && proto === 'http' && !isLocal && !req.path.startsWith('/api/health')) {
      return res.redirect(301, `https://${host}${req.originalUrl}`);
    }
    next();
  });

  // Security headers (iframe-safe for preview environments) & compression
  app.use(helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: { maxAge: 31536000, includeSubDomains: true },
  }));
  app.use(compression());

  // Request telemetry & 5xx alert tracking
  app.use((req, res, next) => {
    monitoringMetrics.totalRequests += 1;
    res.on('finish', () => {
      if (res.statusCode >= 500) {
        monitoringMetrics.error5xxCount += 1;
        recordAlert('critical', 'http_5xx', `Server error ${res.statusCode} on ${req.method} ${req.path}`, {
          statusCode: res.statusCode,
          method: req.method,
          path: req.path,
        });
      }
    });
    next();
  });

  app.use(async (req, res, next) => {
    if (DB_URL && !schemaChecked && !req.path.startsWith('/api/health') && req.path.startsWith('/api/')) {
      try {
        await ensureDatabaseSchema();
      } catch (e) {
        console.error('Lazy schema check failed:', e);
      }
    }
    next();
  });

  app.use((req, res, next) => {
    const allowedOrigins = getAllowedOrigins(req.headers.host);
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'), false);
      },
      credentials: true,
    })(req, res, next);
  });
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ limit: '15mb', extended: true }));

  // Global error handler
  app.use((err: any, req: any, res: any, next: any) => {
    console.error('Global error handler caught:', err);
    if (err.message === 'Not allowed by CORS') {
      return res.status(403).json({ error: 'Cross-origin request blocked' });
    }
    res.status(500).json({ error: 'Internal server error' });
  });

  // Health check
  app.get('/api/health', async (req, res) => {
    try {
      if (req.query.init === 'true') {
        // Trigger schema check manually if requested
        await ensureDatabaseSchema();
      }
      res.json({ 
        status: 'ok', 
        environment: process.env.VERCEL ? 'vercel' : 'local',
        db_ready: schemaChecked,
        timestamp: new Date().toISOString() 
      });
    } catch (error) {
      res.status(500).json({ status: 'error', error: String(error) });
    }
  });

  // Database Health check
  app.get('/api/db-health', async (req, res) => {
    try {
      
      const result = await sql`SELECT 1 as health`;
      res.json({ status: 'ok', database: 'connected', result });
    } catch (error) {
      console.error('DB Health Check Error:', error);
      res.status(500).json({ 
        status: 'error', 
        message: 'Database connection failed', 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  // Test DB connection immediately if configured
  if (DB_URL) {
    (async () => {
      try {
        const start = Date.now();
        const result = await sql`SELECT 1 as health`;
        monitoringMetrics.lastDbLatencyMs = Date.now() - start;
        monitoringMetrics.lastDbCheckAt = new Date().toISOString();
        monitoringMetrics.dbStatus = 'ok';
        console.log('Database connection test successful:', result);
      } catch (error: any) {
        monitoringMetrics.dbStatus = 'error';
        if (error.message?.includes('data transfer quota')) {
          console.warn('Database connection test failed: Database quota exceeded.');
        } else {
          console.error('Database connection test failed:', error.message || error);
        }
      }
    })();
  }

  // Middleware
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
      console.log('authenticateToken: No token provided');
      return res.status(401).json({ error: 'Unauthorized', details: 'No token provided' });
    }

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) {
        console.log('authenticateToken: Token verification failed:', err.message, 'Token:', token);
        return res.status(403).json({ error: 'Forbidden', details: err.message });
      }
      req.user = user;
      next();
    });
  };

  const authorizeRole = (roles: string[]) => {
    return (req: any, res: any, next: any) => {
      if (!req.user) {
        console.log('authorizeRole: No user in request');
        return res.status(401).json({ error: 'Unauthorized' });
      }
      if (!roles.includes(req.user.role)) {
        console.log('authorizeRole: User role', req.user.role, 'not in allowed roles:', roles);
        return res.status(403).json({ error: 'Access denied' });
      }
      next();
    };
  };

  const authRateLimiter = createRateLimiter(15 * 60 * 1000, 25, 'auth');
  const publicFormRateLimiter = createRateLimiter(15 * 60 * 1000, 20, 'public_form');

  // Auth Routes
  app.post('/api/auth/register', authRateLimiter, async (req, res) => {
    try {
      if (hasSpamTrapTriggered(req.body)) {
        return res.status(400).json({ error: 'Invalid submission detected' });
      }
      const { email, password, name, contact_info, address } = req.body;
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address (check for typos like gmial.com).' });
      }
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      }
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = await sql`SELECT id FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
      if (existing.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const result = await sql`
        INSERT INTO users (email, password_hash, name, role, contact_info, address)
        VALUES (${normalizedEmail}, ${hashedPassword}, ${name.trim()}, 'customer', ${contact_info || null}, ${address || null})
        RETURNING id, email, name, role, address
      `;
      const newUser = result[0];
      await logActivity(newUser.id, 'User Registered', { email: newUser.email, name: newUser.name });
      res.json(newUser);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock user.');
        return res.json({ id: 'mock-user-id', email: req.body.email, name: req.body.name, role: 'customer', address: req.body.address });
      }
      console.error('Register error:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  app.post('/api/auth/login', authRateLimiter, async (req, res) => {
    try {
      if (hasSpamTrapTriggered(req.body)) {
        return res.status(400).json({ error: 'Invalid submission detected' });
      }
      const { email, password } = req.body;
      if (!isValidEmail(email) || typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Valid email and password are required.' });
      }
      const normalizedEmail = email.trim().toLowerCase();
      console.log(`Login attempt for: ${normalizedEmail}`);

      const users = await sql`SELECT * FROM users WHERE email = ${normalizedEmail}`;
      if (users.length === 0) {
        monitoringMetrics.authFailureCount += 1;
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = users[0];
      const validPassword = await bcrypt.compare(password, user.password_hash);
      if (!validPassword) {
        monitoringMetrics.authFailureCount += 1;
        const ip = String(req.ip || 'unknown');
        const now = Date.now();
        const recent = (authFailureTimestampsByIp.get(ip) || []).filter(t => now - t < 5 * 60 * 1000);
        recent.push(now);
        authFailureTimestampsByIp.set(ip, recent);
        if (recent.length >= 5) {
          recordAlert('warning', 'auth_spike', `Repeated failed login attempts detected (${recent.length} in 5m)`, { ip, email: normalizedEmail });
        }
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      console.log(`Login successful for: ${normalizedEmail} (Role: ${user.role})`);
      await logActivity(user.id, 'User Logged In', { role: user.role });
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name },
        JWT_SECRET,
        { expiresIn: '30d' }
      );

      res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, address: user.address, contact_info: user.contact_info } });
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        return res.status(503).json({ error: 'Service temporarily unavailable due to database quota.' });
      }
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  app.get('/api/auth/bootstrap-status', async (req, res) => {
    try {
      const admins = await sql`SELECT id FROM users WHERE role = 'super_admin' LIMIT 1`;
      res.json({ needsBootstrap: admins.length === 0 });
    } catch {
      res.json({ needsBootstrap: false });
    }
  });

  app.post('/api/auth/bootstrap-admin', authRateLimiter, async (req, res) => {
    try {
      const { email, password, name } = req.body;
      if (!isValidEmail(email) || typeof password !== 'string' || password.length < 10) {
        return res.status(400).json({ error: 'Valid email and password (min 10 chars) are required.' });
      }
      const existingAdmins = await sql`SELECT id FROM users WHERE role = 'super_admin' LIMIT 1`;
      if (existingAdmins.length > 0) {
        return res.status(403).json({ error: 'Admin account has already been claimed.' });
      }
      const hashedPassword = await bcrypt.hash(password, 12);
      const created = await sql`
        INSERT INTO users (email, password_hash, name, role)
        VALUES (${email.trim().toLowerCase()}, ${hashedPassword}, ${(name || 'Super Admin').trim()}, 'super_admin')
        RETURNING id, email, name, role
      `;
      res.json({ success: true, user: created[0] });
    } catch (error) {
      console.error('Bootstrap admin error:', error);
      res.status(500).json({ error: 'Failed to claim admin account' });
    }
  });

  app.get('/api/auth/me', authenticateToken, async (req: any, res) => {
    try {
      const user = await sql`
        SELECT id, email, name, role, contact_info, address, profile_image_url, staff_id, created_at
        FROM users
        WHERE id = ${req.user.id}
      `;
      if (user.length > 0) {
        res.json(user[0]);
      } else {
        res.status(404).json({ error: 'User not found' });
      }
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning user from verified token.');
        return res.json({ id: req.user.id, email: req.user.email, name: req.user.name, role: req.user.role });
      }
      res.status(500).json({ error: 'Failed to fetch user' });
    }
  });

  // Google OAuth Security: exact registered redirect URIs, cryptographic state, minimal scopes
  const oauthStateStore = new Map<string, { createdAt: number; redirectUri: string }>();

  const getAllowedOAuthRedirectUris = (): string[] => {
    const uris: string[] = [];
    if (process.env.GOOGLE_REDIRECT_URI) {
      process.env.GOOGLE_REDIRECT_URI.split(',').map(s => s.trim()).filter(Boolean).forEach(u => uris.push(u));
    }
    if (APP_URL) {
      uris.push(`${APP_URL.replace(/\/$/, '')}/api/auth/google/callback`);
    }
    if (process.env.VERCEL_URL) {
      uris.push(`https://${process.env.VERCEL_URL}/api/auth/google/callback`);
    }
    if (process.env.ALLOWED_ORIGINS) {
      process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean).forEach(o => {
        uris.push(`${o.replace(/\/$/, '')}/api/auth/google/callback`);
      });
    }
    if (process.env.NODE_ENV !== 'production') {
      uris.push('http://localhost:3000/api/auth/google/callback');
      uris.push('http://127.0.0.1:3000/api/auth/google/callback');
    }
    return Array.from(new Set(uris));
  };

  const resolveExactOAuthRedirectUri = (req: any): string | null => {
    const allowlist = getAllowedOAuthRedirectUris();
    if (allowlist.length === 0) return null;
    const forwardedProto = (req.headers['x-forwarded-proto'] as string || req.protocol || 'https').split(',')[0].trim();
    const host = req.get('host');
    const candidate = host ? `${forwardedProto}://${host}/api/auth/google/callback` : '';
    const exactMatch = allowlist.find(uri => uri === candidate);
    if (exactMatch) return exactMatch;
    if (APP_URL) {
      const appCallback = `${APP_URL.replace(/\/$/, '')}/api/auth/google/callback`;
      if (allowlist.includes(appCallback)) return appCallback;
    }
    return null;
  };

  const signOAuthState = (state: string, redirectUri: string): string => {
    const payload = `${state}.${Buffer.from(redirectUri).toString('base64url')}.${Date.now()}`;
    const sig = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('hex');
    return `${payload}.${sig}`;
  };

  const verifySignedOAuthState = (cookieVal: string | undefined, queryState: string): string | null => {
    if (!cookieVal) return null;
    const parts = cookieVal.split('.');
    if (parts.length !== 4) return null;
    const [cookieState, encodedUri, tsStr, sig] = parts;
    const payload = `${cookieState}.${encodedUri}.${tsStr}`;
    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('hex');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
    const stateBuf = Buffer.from(cookieState, 'utf8');
    const queryBuf = Buffer.from(queryState, 'utf8');
    if (stateBuf.length !== queryBuf.length || !crypto.timingSafeEqual(stateBuf, queryBuf)) return null;
    const issuedAt = Number(tsStr);
    if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > 10 * 60 * 1000) return null;
    try {
      return Buffer.from(encodedUri, 'base64url').toString('utf8');
    } catch {
      return null;
    }
  };

  // Google OAuth Routes
  app.get('/api/auth/google/url', (req, res) => {
    if (!googleClient || !GOOGLE_CLIENT_ID) {
      return res.status(500).json({ error: 'Google OAuth not configured' });
    }

    const redirectUri = resolveExactOAuthRedirectUri(req);
    if (!redirectUri) {
      recordAlert('warning', 'oauth_redirect', 'Blocked Google OAuth initiation with unregistered redirect URI', { host: req.get('host') });
      return res.status(400).json({ error: 'OAuth redirect URI is not registered in exact allowlist.' });
    }

    // Prune expired states
    const now = Date.now();
    for (const [k, v] of oauthStateStore.entries()) {
      if (now - v.createdAt > 10 * 60 * 1000) oauthStateStore.delete(k);
    }

    const state = crypto.randomBytes(32).toString('hex');
    oauthStateStore.set(state, { createdAt: now, redirectUri });

    const signedCookieState = signOAuthState(state, redirectUri);
    res.cookie('zenith_oauth_state', signedCookieState, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      maxAge: 10 * 60 * 1000,
      path: '/api/auth/google/callback',
    } as any);

    const url = googleClient.generateAuthUrl({
      scope: ['openid', 'https://www.googleapis.com/auth/userinfo.email'],
      redirect_uri: redirectUri,
      state,
    });
    res.json({ url });
  });

  app.get('/api/auth/google/callback', async (req, res) => {
    try {
      const { code, state } = req.query;
      if (!googleClient || !GOOGLE_CLIENT_ID || typeof code !== 'string' || typeof state !== 'string' || !state) {
        return res.status(400).send('Invalid OAuth callback request');
      }

      const allowlist = getAllowedOAuthRedirectUris();
      const storedEntry = oauthStateStore.get(state);
      oauthStateStore.delete(state); // Single-use

      const cookies = parseCookies(req.headers.cookie);
      const cookieVerifiedRedirectUri = verifySignedOAuthState(cookies.zenith_oauth_state, state);
      res.clearCookie('zenith_oauth_state', { path: '/api/auth/google/callback', httpOnly: true, secure: true, sameSite: 'none', partitioned: true } as any);

      let verifiedRedirectUri: string | null = null;
      if (storedEntry && Date.now() - storedEntry.createdAt <= 10 * 60 * 1000) {
        verifiedRedirectUri = storedEntry.redirectUri;
      } else if (cookieVerifiedRedirectUri) {
        verifiedRedirectUri = cookieVerifiedRedirectUri;
      }

      if (!verifiedRedirectUri || !allowlist.includes(verifiedRedirectUri)) {
        recordAlert('warning', 'oauth_state', 'Rejected OAuth callback with invalid or missing state/redirect URI');
        return res.status(403).send('Invalid or expired OAuth state parameter');
      }

      const { tokens } = await googleClient.getToken({
        code,
        redirect_uri: verifiedRedirectUri
      });

      googleClient.setCredentials(tokens);

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokens.access_token}` }
      });
      if (!userInfoRes.ok) {
        return res.status(401).send('Failed to verify Google user email');
      }
      const userInfo: any = await userInfoRes.json();
      if (!userInfo.email || userInfo.email_verified === false) {
        return res.status(403).send('Verified email required');
      }

      const normalizedEmail = String(userInfo.email).trim().toLowerCase();
      const users = await sql`SELECT * FROM users WHERE email = ${normalizedEmail}`;
      let user;

      if (users.length === 0) {
        const defaultName = normalizedEmail.split('@')[0].replace(/[._-]+/g, ' ').slice(0, 60) || 'Zenith Customer';
        const result = await sql`
          INSERT INTO users (email, password_hash, name, role)
          VALUES (${normalizedEmail}, 'google-auth-no-password', ${defaultName}, 'customer')
          RETURNING id, email, name, role, address, contact_info
        `;
        user = result[0];
      } else {
        user = users[0];
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name },
        JWT_SECRET,
        { expiresIn: '30d' }
      );

      const userPayload = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        address: user.address,
        contact_info: user.contact_info
      };

      const targetOrigin = new URL(verifiedRedirectUri).origin;
      const safeTokenJson = JSON.stringify(token).replace(/</g, '\\u003c');
      const safeUserJson = JSON.stringify(userPayload).replace(/</g, '\\u003c');
      const safeOriginJson = JSON.stringify(targetOrigin).replace(/</g, '\\u003c');

      res.send(`
        <html>
          <body style="background: white;">
            <script>
              if (window.opener) {
                window.opener.postMessage({
                  type: 'OAUTH_AUTH_SUCCESS',
                  token: ${safeTokenJson},
                  user: ${safeUserJson}
                }, ${safeOriginJson});
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
          </body>
        </html>
      `);
    } catch (error) {
      console.error('Google Auth error:', error);
      res.status(500).send('Authentication failed');
    }
  });

  // Exchange Rate Routes
  app.get('/api/exchange-rate', async (req, res) => {
    try {
      const result = await sql`SELECT value FROM settings WHERE key = 'exchange_rate'`;
      res.json({ exchange_rate: result[0]?.value || '1' });
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock exchange rate.');
        return res.json({ exchange_rate: '1' });
      }
      res.status(500).json({ error: 'Failed to fetch exchange rate' });
    }
  });

  app.put('/api/admin/exchange-rate', authenticateToken, authorizeRole(['super_admin', 'accountant', 'manager']), async (req: any, res) => {
    try {
      const { exchange_rate } = req.body;
      await sql`UPDATE settings SET value = ${exchange_rate} WHERE key = 'exchange_rate'`;
      res.json({ message: 'Exchange rate updated' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update exchange rate' });
    }
  });

  app.post('/api/paystack/initialize', async (req: any, res) => {
    const { email, orderId } = req.body;
    try {
      if (!orderId) {
        return res.status(400).json({ error: 'Order ID is required' });
      }
      const orderRes = await sql`SELECT id, user_id, guest_email, total_amount FROM orders WHERE id = ${Number(orderId)}`;
      if (orderRes.length === 0) {
        return res.status(404).json({ error: 'Order not found' });
      }
      const order = orderRes[0];
      if (order.user_id) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) return res.status(401).json({ error: 'Authentication required for this order' });
        try {
          const decoded: any = jwt.verify(token, JWT_SECRET);
          if (Number(decoded.id) !== Number(order.user_id) && !STAFF_ROLES.includes(decoded.role)) {
            return res.status(403).json({ error: 'Access denied' });
          }
        } catch {
          return res.status(403).json({ error: 'Invalid token' });
        }
      }
      const verifiedEmail = order.guest_email || email;
      if (!isValidEmail(verifiedEmail)) {
        return res.status(400).json({ error: 'Valid customer email is required' });
      }
      const verifiedAmountKobo = Math.round(Number(order.total_amount) * 100);
      const response = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: verifiedEmail,
          amount: verifiedAmountKobo,
          reference: `order_${order.id}_${Date.now()}`
        })
      });
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error('Paystack initialization error:', error);
      recordAlert('critical', 'payment_init', 'Paystack payment initialization failed');
      res.status(500).json({ error: 'Failed to initialize payment' });
    }
  });

  // API Routes
  app.get('/api/departments', async (req, res) => {
    console.log('GET /api/departments request received');
    try {
      console.time('fetchDepartments');
      const rows = await sql`SELECT name FROM departments ORDER BY name ASC`;
      console.timeEnd('fetchDepartments');
      
      if (rows.length === 0) {
        console.log('No departments found, returning mock data');
        return res.json(MOCK_DEPARTMENTS);
      }
      
      const departments = ["All", ...rows.map((r: any) => r.name)];
      console.log(`Returning ${departments.length} departments`);
      res.json(departments);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock departments.');
      } else {
        console.error('Error fetching departments:', error);
      }
      res.json(MOCK_DEPARTMENTS); // Fallback to mock on error
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      console.time('fetchProducts');
      const products = await sql`
        SELECT p.id, p.name, p.price, p.original_price as "originalPrice", p.discount_percentage as "discountPercentage", p.image_url as image, p.stock_quantity as stock, d.name as department, p.description, p.options, p.option_price_modifiers as "optionPriceModifiers", p.color_images as "colorImages", p.gallery, p.option_images as "optionImages"
        FROM products p
        LEFT JOIN departments d ON p.department_id = d.id
      `;
      console.timeEnd('fetchProducts');
      
      if (products.length === 0) {
        return res.json(MOCK_PRODUCTS);
      }
      
      res.json(products);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock products.');
      } else {
        console.error('Error fetching products:', error);
      }
      res.json(MOCK_PRODUCTS); // Fallback to mock on error
    }
  });

  app.post('/api/log-search', async (req: any, res) => {
    const { query } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    let userId = null;
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
      } catch (err) {
        // Ignore invalid token
      }
    }

    if (query && query.trim()) {
      await logActivity(userId, 'Search', { query: query.trim() });
    }
    res.json({ success: true });
  });

  app.get('/api/recommendations/categories', async (req: any, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    let userId = null;
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
      } catch (err) {
        // Ignore invalid token
      }
    }

    try {
      let recommendedCategories: string[] = [];
      
      if (userId) {
        // Get user's search history
        const history = await sql`
          SELECT details->>'query' as query
          FROM activities
          WHERE user_id = ${userId} AND action = 'Search'
          ORDER BY created_at DESC
          LIMIT 50
        `;

        if (history.length > 0) {
          const searchTerms = history.map((h: any) => h.query.toLowerCase());
          
          // Find categories that match search terms
          const allDepts = await sql`SELECT name FROM departments`;
          const deptNames = allDepts.map((d: any) => d.name);
          
          // Simple matching: if search term contains category name or vice versa
          const matchedDepts = deptNames.filter(name => 
            searchTerms.some(term => term.includes(name.toLowerCase()) || name.toLowerCase().includes(term))
          );

          if (matchedDepts.length > 0) {
            recommendedCategories = matchedDepts;
          }
        }
      }

      // If no matches or not logged in, pick random categories
      if (recommendedCategories.length === 0) {
        const allDepts = await sql`SELECT name FROM departments`;
        const deptNames = allDepts.map((d: any) => d.name);
        // Shuffle and pick 3
        recommendedCategories = deptNames.sort(() => 0.5 - Math.random()).slice(0, 3);
      }

      // Remove duplicates and limit
      recommendedCategories = [...new Set(recommendedCategories)].slice(0, 4);

      res.json(recommendedCategories);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock recommendations.');
        return res.json(['Chefs Specials', 'Appetizers', 'Main Courses']);
      }
      console.error('Error fetching recommendations:', error);
      res.status(500).json({ error: 'Failed to fetch recommendations' });
    }
  });

  app.post('/api/init-db', authRateLimiter, async (req: any, res) => {
    try {
      const shouldReset = req.query.reset === 'true';

      // Check if any users exist to allow initial non-destructive bootstrap
      let usersExist = false;
      try {
        const users = await sql`SELECT id FROM users LIMIT 1`;
        usersExist = users.length > 0;
      } catch (e: any) {
        if (!DB_URL) {
          return res.status(503).json({ error: 'Database connection is not configured.' });
        }
        // Table might not exist yet on initial bootstrap
        usersExist = false;
      }

      let verifiedAdminRow: any = null;

      if (usersExist || shouldReset) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        let decodedUser: any;
        try {
          decodedUser = jwt.verify(token, JWT_SECRET);
          if (decodedUser.role !== 'super_admin') {
            return res.status(403).json({ error: 'Super admin access required' });
          }
          req.user = decodedUser;
        } catch (err) {
          return res.status(403).json({ error: 'Invalid token' });
        }

        if (shouldReset) {
          const password = req.body?.password;
          if (typeof password !== 'string' || password.length === 0) {
            return res.status(400).json({ error: 'Please enter your login password to verify database deletion.' });
          }

          const adminRes = await sql`
            SELECT id, email, name, role, password_hash
            FROM users
            WHERE id = ${decodedUser.id} AND role = 'super_admin'
            LIMIT 1
          `;
          if (adminRes.length === 0) {
            return res.status(403).json({ error: 'Super admin account not found.' });
          }

          verifiedAdminRow = adminRes[0];
          if (
            !verifiedAdminRow.password_hash ||
            verifiedAdminRow.password_hash === 'google-auth-no-password' ||
            !String(verifiedAdminRow.password_hash).startsWith('$2')
          ) {
            return res.status(403).json({ error: 'Your account uses external sign-in and has no login password configured for database deletion.' });
          }

          const passwordValid = await bcrypt.compare(password, verifiedAdminRow.password_hash);
          if (!passwordValid) {
            monitoringMetrics.authFailureCount += 1;
            recordAlert('warning', 'db_reset_denied', 'Denied database deletion due to invalid super_admin password', {
              adminId: decodedUser.id,
              email: decodedUser.email,
            });
            return res.status(401).json({ error: 'Incorrect login password. Database deletion cancelled.' });
          }
        }
      }

      if (shouldReset) {
        recordAlert('critical', 'db_reset', `Database reset executed by verified super_admin (${verifiedAdminRow?.email || req.user?.email})`, {
          adminId: req.user?.id,
        });
        await sql`DROP TABLE IF EXISTS transactions CASCADE`;
        await sql`DROP TABLE IF EXISTS order_items CASCADE`;
        await sql`DROP TABLE IF EXISTS orders CASCADE`;
        await sql`DROP TABLE IF EXISTS products CASCADE`;
        await sql`DROP TABLE IF EXISTS departments CASCADE`;
        await sql`DROP TABLE IF EXISTS users CASCADE`;
        schemaChecked = false;
      }

      await ensureDatabaseSchema();

      // Preserve the executing verified super_admin credentials so they remain signed in cleanly
      if (shouldReset && verifiedAdminRow) {
        await sql`
          INSERT INTO users (email, password_hash, name, role)
          VALUES (${verifiedAdminRow.email}, ${verifiedAdminRow.password_hash}, ${verifiedAdminRow.name}, 'super_admin')
          ON CONFLICT (email) DO UPDATE SET
            password_hash = EXCLUDED.password_hash,
            role = 'super_admin'
        `;
      }

      res.json({ success: true, message: shouldReset ? 'Database deleted and reinitialized successfully' : 'Database initialized successfully' });
    } catch (error) {
      console.error('Init DB error:', error);
      res.status(500).json({ error: 'Failed to initialize database' });
    }
  });


  async function logActivity(userId: number, action: string, details?: any) {
    try {
      const result = await sql`
        INSERT INTO activities (user_id, action, details)
        VALUES (${userId}, ${action}, ${details ? JSON.stringify(details) : null})
        RETURNING *
      `;
      
      const activity = result[0];
      // Get user name for the activity
      const userRes = await sql`SELECT name FROM users WHERE id = ${userId}`;
      if (userRes.length > 0) {
        activity.user_name = userRes[0].name;
      }
      
      // Only broadcast staff/customer activities to authenticated admin room
      io.to('admin_room').emit('activityAdded', activity);
    } catch (error) {
      console.error('Failed to log activity:', error);
    }
  }

  async function reduceStock(orderId: number | string) {
    try {
      // Check if already reduced
      const order = await sql`SELECT stock_reduced FROM orders WHERE id = ${orderId}`;
      if (order.length === 0 || order[0].stock_reduced) return;

      const items = await sql`SELECT product_id, quantity FROM order_items WHERE order_id = ${orderId}`;
      const thresholdRes = await sql`SELECT value FROM settings WHERE key = 'minStockThreshold'`;
      const minThreshold = Number(thresholdRes[0]?.value || 5);
      
      for (const item of items) {
        const result = await sql`
          UPDATE products 
          SET stock_quantity = GREATEST(0, stock_quantity - ${item.quantity})
          WHERE id = ${item.product_id}
          RETURNING stock_quantity as stock, id, name
        `;

        // Emit socket event for real-time stock update
        if (io && result.length > 0) {
          if (Number(result[0].stock) <= minThreshold) {
            recordAlert('warning', 'low_stock', `Low stock alert for ${result[0].name}: ${result[0].stock} left`, {
              productId: result[0].id,
              stock: result[0].stock,
              threshold: minThreshold,
            });
          }
          const productRes = await sql`SELECT p.*, d.name as department FROM products p JOIN departments d ON p.department_id = d.id WHERE p.id = ${item.product_id}`;
          if (productRes.length > 0) {
            io.emit('productUpdated', productRes[0]);
          }
        }
      }

      await sql`UPDATE orders SET stock_reduced = TRUE WHERE id = ${orderId}`;
      console.log(`Stock reduced for order ${orderId}`);
    } catch (error) {
      console.error(`Failed to reduce stock for order ${orderId}:`, error);
    }
  }

  async function restoreStock(orderId: number | string) {
    try {
      // Check if actually reduced
      const order = await sql`SELECT stock_reduced FROM orders WHERE id = ${orderId}`;
      if (order.length === 0 || !order[0].stock_reduced) return;

      const items = await sql`SELECT product_id, quantity FROM order_items WHERE order_id = ${orderId}`;
      
      for (const item of items) {
        await sql`
          UPDATE products 
          SET stock_quantity = stock_quantity + ${item.quantity}
          WHERE id = ${item.product_id}
        `;
      }

      await sql`UPDATE orders SET stock_reduced = FALSE WHERE id = ${orderId}`;
      console.log(`Stock restored for order ${orderId}`);
    } catch (error) {
      console.error(`Failed to restore stock for order ${orderId}:`, error);
    }
  }

  let schemaChecked = false;
  async function ensureDatabaseSchema() {
    if (schemaChecked) return;
    try {
      console.time('schemaCheck');
      const tableCheck = await sql`SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'`;
      const existingTables = tableCheck.map((t: any) => t.tablename);

      // Core Tables
      if (!existingTables.includes('departments')) {
        await sql`CREATE TABLE IF NOT EXISTS departments (id BIGSERIAL PRIMARY KEY, name VARCHAR(255) UNIQUE NOT NULL, image_url TEXT)`;
      }
      
      if (!existingTables.includes('products')) {
        await sql`CREATE TABLE IF NOT EXISTS products (
          id BIGSERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          original_price DECIMAL(10, 2),
          discount_percentage INTEGER,
          image_url TEXT,
          description TEXT,
          stock_quantity INTEGER DEFAULT 100,
          department_id BIGINT REFERENCES departments(id) ON DELETE CASCADE,
          options JSONB,
          option_price_modifiers JSONB,
          color_images JSONB,
          gallery JSONB,
          option_images JSONB
        )`;
      }

      if (!existingTables.includes('users')) {
        await sql`CREATE TABLE IF NOT EXISTS users (
          id BIGSERIAL PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          name VARCHAR(255) NOT NULL,
          role VARCHAR(50) DEFAULT 'customer',
          contact_info TEXT,
          address TEXT,
          profile_image_url TEXT,
          staff_id VARCHAR(50) UNIQUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      if (!existingTables.includes('activities')) {
        await sql`CREATE TABLE IF NOT EXISTS activities (
          id BIGSERIAL PRIMARY KEY,
          user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
          action TEXT NOT NULL,
          details JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      if (!existingTables.includes('orders')) {
        await sql`CREATE TABLE IF NOT EXISTS orders (
          id BIGSERIAL PRIMARY KEY,
          user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
          staff_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
          guest_name VARCHAR(255),
          guest_email VARCHAR(255),
          guest_contact VARCHAR(255),
          total_amount DECIMAL(10, 2) NOT NULL,
          status VARCHAR(50) DEFAULT 'PLACED',
          delivery_status VARCHAR(50) DEFAULT 'Placed',
          order_type VARCHAR(50) DEFAULT 'pickup',
          payment_method VARCHAR(50) DEFAULT 'card',
          payment_reference VARCHAR(255),
          payment_status VARCHAR(50) DEFAULT 'PENDING',
          delivery_address TEXT,
          order_number VARCHAR(20) UNIQUE,
          stock_reduced BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      if (!existingTables.includes('order_items')) {
        await sql`CREATE TABLE IF NOT EXISTS order_items (
          id BIGSERIAL PRIMARY KEY,
          order_id BIGINT REFERENCES orders(id) ON DELETE CASCADE,
          product_id BIGINT REFERENCES products(id) ON DELETE SET NULL,
          quantity INTEGER NOT NULL,
          price_at_purchase DECIMAL(10, 2) NOT NULL,
          customizations JSONB
        )`;
      }

      if (!existingTables.includes('transactions')) {
        await sql`CREATE TABLE IF NOT EXISTS transactions (
          id BIGSERIAL PRIMARY KEY,
          order_id BIGINT REFERENCES orders(id) ON DELETE CASCADE,
          amount DECIMAL(10, 2) NOT NULL,
          payment_method VARCHAR(50) DEFAULT 'card',
          payment_reference VARCHAR(255),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      if (!existingTables.includes('settings')) {
        await sql`CREATE TABLE IF NOT EXISTS settings (key VARCHAR(255) PRIMARY KEY, value VARCHAR(255) NOT NULL)`;
        await sql`INSERT INTO settings (key, value) VALUES ('exchange_rate', '1') ON CONFLICT (key) DO NOTHING`;
      }

      if (!existingTables.includes('roles')) {
        await sql`CREATE TABLE IF NOT EXISTS roles (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) UNIQUE NOT NULL,
          description TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
        await sql`INSERT INTO roles (name) VALUES ('super_admin'), ('staff'), ('accountant'), ('secretary'), ('manager'), ('counter_staff') ON CONFLICT (name) DO NOTHING`;
      }

      if (!existingTables.includes('newsletter_subscribers')) {
        await sql`CREATE TABLE IF NOT EXISTS newsletter_subscribers (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      if (!existingTables.includes('feedback')) {
        await sql`CREATE TABLE IF NOT EXISTS feedback (
          id SERIAL PRIMARY KEY,
          product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
          user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          guest_name VARCHAR(255),
          rating INTEGER CHECK (rating >= 1 AND rating <= 5),
          comment TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      if (!existingTables.includes('staff_departments')) {
        await sql`CREATE TABLE IF NOT EXISTS staff_departments (
          staff_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
          department_id BIGINT REFERENCES departments(id) ON DELETE CASCADE,
          PRIMARY KEY (staff_id, department_id)
        )`;
      }

      if (!existingTables.includes('analytics_events')) {
        await sql`CREATE TABLE IF NOT EXISTS analytics_events (
          id BIGSERIAL PRIMARY KEY,
          event_name VARCHAR(100) NOT NULL,
          page_path VARCHAR(255),
          label VARCHAR(255),
          metadata JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`;
      }

      // Column Migrations (Only run if necessary)
      // These ensure that existing tables are up to date without being too slow
      try {
        await sql`ALTER TABLE products DROP CONSTRAINT IF EXISTS products_name_key`;
        await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT`;
        await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS original_price DECIMAL(10, 2)`;
        await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_percentage INTEGER`;
        await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS options JSONB`;
        await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS option_price_modifiers JSONB`;
        
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_name VARCHAR(255)`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_email VARCHAR(255)`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_contact VARCHAR(255)`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(255)`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50)`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'pending'`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_reduced BOOLEAN DEFAULT FALSE`;
        await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS staff_id BIGINT REFERENCES users(id)`;
        
        await sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(255)`;
        await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT`;
      } catch (e) {
        console.warn('Migration warning:', e);
      }

      // Initial admin creation only when INITIAL_ADMIN_PASSWORD is explicitly configured via env
      const initialAdminPassword = process.env.INITIAL_ADMIN_PASSWORD;
      const superAdminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'harristotle84@gmail.com').trim().toLowerCase();
      if (initialAdminPassword && initialAdminPassword.length >= 10) {
        const existingAdmin = await sql`SELECT id FROM users WHERE role = 'super_admin' LIMIT 1`;
        if (existingAdmin.length === 0) {
          const adminPassword = await bcrypt.hash(initialAdminPassword, 12);
          await sql`
            INSERT INTO users (email, password_hash, name, role)
            VALUES (${superAdminEmail}, ${adminPassword}, 'Super Admin', 'super_admin')
            ON CONFLICT (email) DO NOTHING
          `;
        }
      }

      // Seeding / Top-up logic: ensure every catalog category exists and has at least 20 items
      const existingDeptCounts = await sql`
        SELECT d.id, d.name, COUNT(p.id)::int AS item_count
        FROM departments d
        LEFT JOIN products p ON p.department_id = d.id
        GROUP BY d.id, d.name
      `;
      const deptMap = new Map<string, { id: number; item_count: number }>();
      for (const row of existingDeptCounts) {
        deptMap.set(row.name, { id: Number(row.id), item_count: Number(row.item_count) });
      }

      for (const deptName of Object.keys(REAL_PRODUCTS)) {
        let deptInfo = deptMap.get(deptName);
        if (!deptInfo) {
          const inserted = await sql`
            INSERT INTO departments (name) VALUES (${deptName})
            ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
            RETURNING id
          `;
          deptInfo = { id: Number(inserted[0].id), item_count: 0 };
        }

        if (deptInfo.item_count < 20) {
          const existingProducts = await sql`
            SELECT LOWER(name) AS lname FROM products WHERE department_id = ${deptInfo.id}
          `;
          const existingNames = new Set(existingProducts.map((r: any) => r.lname));

          for (const product of REAL_PRODUCTS[deptName]) {
            if (!existingNames.has(String(product.name).toLowerCase())) {
              await sql`
                INSERT INTO products (name, price, original_price, discount_percentage, image_url, description, stock_quantity, department_id, options, option_price_modifiers, color_images)
                VALUES (${product.name}, ${product.price}, ${product.original_price || null}, ${product.discount_percentage || null}, ${product.image}, ${product.description || ''}, 100, ${deptInfo.id}, ${product.options ? JSON.stringify(product.options) : null}, ${product.optionPriceModifiers ? JSON.stringify(product.optionPriceModifiers) : null}, ${product.color_images ? JSON.stringify(product.color_images) : null})
              `;
              existingNames.add(String(product.name).toLowerCase());
            }
          }
        }
      }

      schemaChecked = true;
      console.timeEnd('schemaCheck');
      console.log('Database schema initialization complete');
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Failed to ensure database schema: Database quota exceeded.');
      } else {
        console.error('Failed to ensure database schema:', error);
      }
    }
  }

  // Initialize DB schema ONLY if not on Vercel and not in test mode
  if (!process.env.VERCEL && !process.env.ZENITH_TEST && DB_URL) {
    (async () => {
      try {
        await ensureDatabaseSchema();
        console.log('Database schema initialization complete');
      } catch (error) {
        console.error('Background database initialization failed:', error);
      }
    })();

    // Periodic Monitoring Health Agent (every 60s)
    const monitorTimer = setInterval(async () => {
      try {
        const start = Date.now();
        await sql`SELECT 1`;
        const latency = Date.now() - start;
        monitoringMetrics.lastDbLatencyMs = latency;
        monitoringMetrics.lastDbCheckAt = new Date().toISOString();
        monitoringMetrics.dbStatus = latency > 2000 ? 'degraded' : 'ok';
        if (latency > 2000) {
          recordAlert('warning', 'db_latency', `High database latency detected (${latency}ms)`, { latencyMs: latency });
        }
      } catch (err: any) {
        monitoringMetrics.dbStatus = 'error';
        recordAlert('critical', 'db_connectivity', `Database health check failed: ${err?.message || 'Unknown error'}`);
      }
      const mem = process.memoryUsage();
      if (mem.heapTotal > 0 && mem.heapUsed / mem.heapTotal > 0.9) {
        recordAlert('warning', 'memory_pressure', 'Node heap memory utilization exceeded 90%', {
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
        });
      }
    }, 60 * 1000);
    monitorTimer.unref();
  }

  app.put('/api/auth/me', authenticateToken, async (req: any, res) => {
    console.log('PUT /api/auth/me called');
    try {
      const { name, contact_info, profile_image_url, address } = req.body;
      console.log('Request body:', req.body);
      const result = await sql`
        UPDATE users 
        SET name = COALESCE(${name}, name), 
            contact_info = COALESCE(${contact_info}, contact_info), 
            profile_image_url = COALESCE(${profile_image_url}, profile_image_url),
            address = COALESCE(${address}, address)
        WHERE id = ${req.user.id}
        RETURNING id, email, name, role, contact_info, address, profile_image_url, staff_id, created_at
      `;
      
      if (result.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Log activity if the user is a staff member or admin
      if (['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff'].includes(req.user.role)) {
        await logActivity(req.user.id, 'profile_updated', { updated_fields: Object.keys(req.body) });
      }
      
      res.json(result[0]);
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  app.post('/api/auth/change-password', authenticateToken, async (req: any, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      
      
      const userRes = await sql`SELECT password_hash FROM users WHERE id = ${req.user.id}`;
      if (userRes.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      if (userRes[0].password_hash === 'google-auth-no-password') {
        return res.status(400).json({ error: 'Cannot change password for Google authenticated accounts' });
      }
      
      const isMatch = await bcrypt.compare(currentPassword, userRes[0].password_hash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Incorrect current password' });
      }
      
      const hashedNewPassword = await bcrypt.hash(newPassword, 10);
      await sql`UPDATE users SET password_hash = ${hashedNewPassword} WHERE id = ${req.user.id}`;
      
      await logActivity(req.user.id, 'password_changed');
      res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json({ error: 'Failed to update password' });
    }
  });

  app.get('/api/orders', authenticateToken, async (req: any, res) => {
    try {
      
      let orders;
      if (['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff'].includes(req.user.role)) {
        orders = await sql`
          SELECT o.*, 
                 json_agg(json_build_object(
                   'id', oi.id,
                   'product_name', p.name,
                   'quantity', oi.quantity,
                   'price', oi.price_at_purchase,
                   'image', p.image_url
                 )) as items
          FROM orders o
          JOIN order_items oi ON o.id = oi.order_id
          JOIN products p ON oi.product_id = p.id
          GROUP BY o.id
          ORDER BY o.created_at DESC
        `;
      } else {
        orders = await sql`
          SELECT o.*, 
                 json_agg(json_build_object(
                   'id', oi.id,
                   'product_name', p.name,
                   'quantity', oi.quantity,
                   'price', oi.price_at_purchase,
                   'image', p.image_url
                 )) as items
          FROM orders o
          JOIN order_items oi ON o.id = oi.order_id
          JOIN products p ON oi.product_id = p.id
          WHERE o.user_id = ${req.user.id}
          GROUP BY o.id
          ORDER BY o.created_at DESC
        `;
      }
      res.json(orders);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty orders list.');
        return res.json([]);
      }
      console.error('Fetch user orders error:', error);
      res.status(500).json({ error: 'Failed to fetch your orders' });
    }
  });

  // Settings
  app.get('/api/settings/public', async (req, res) => {
    try {
      const settings = await sql`SELECT * FROM settings WHERE key IN ('heroImageUrl', 'featuredImageUrl1', 'featuredImageUrl2', 'featuredImageUrl3', 'featuredImageUrl4', 'minStockThreshold', 'announcementText', 'announcementEnabled', 'cartReminderTimer', 'cartReminderEnabled', 'cartReminderTimers')`;
      const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
      res.json(settingsMap);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty settings.');
        return res.json({});
      }
      console.error('Get public settings error:', error);
      res.status(500).json({ error: 'Failed to get public settings' });
    }
  });

  app.get('/api/admin/settings', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const settings = await sql`SELECT * FROM settings`;
      const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
      res.json(settingsMap);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty settings.');
        return res.json({});
      }
      console.error('Get settings error:', error);
      res.status(500).json({ error: 'Failed to get settings' });
    }
  });

  const PUBLIC_SETTINGS_KEYS = new Set([
    'heroImageUrl', 'featuredImageUrl1', 'featuredImageUrl2', 'featuredImageUrl3', 'featuredImageUrl4',
    'minStockThreshold', 'announcementText', 'announcementEnabled',
    'cartReminderTimer', 'cartReminderEnabled', 'cartReminderTimers'
  ]);

  app.put('/api/admin/settings', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const { key, value } = req.body;
      if (!key || typeof key !== 'string' || value === undefined) {
        return res.status(400).json({ error: 'Key and value are required' });
      }
      const normalizedKey = key.trim();
      const stringValue = String(value);
      
      await sql`INSERT INTO settings (key, value) VALUES (${normalizedKey}, ${stringValue}) ON CONFLICT (key) DO UPDATE SET value = ${stringValue}`;
      if (PUBLIC_SETTINGS_KEYS.has(normalizedKey)) {
        const publicSettings = await sql`SELECT * FROM settings WHERE key IN ('heroImageUrl', 'featuredImageUrl1', 'featuredImageUrl2', 'featuredImageUrl3', 'featuredImageUrl4', 'minStockThreshold', 'announcementText', 'announcementEnabled', 'cartReminderTimer', 'cartReminderEnabled', 'cartReminderTimers')`;
        const map = publicSettings.reduce((acc: Record<string, string>, s: any) => ({ ...acc, [s.key]: s.value }), {});
        io.emit('settingsUpdated', map);
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Update settings error:', error);
      res.status(500).json({ error: 'Failed to update settings' });
    }
  });

  // Monitoring & Analytics Routes
  app.get('/api/admin/monitoring', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    let lowStockProducts: any[] = [];
    if (DB_URL) {
      try {
        const start = Date.now();
        await sql`SELECT 1`;
        monitoringMetrics.lastDbLatencyMs = Date.now() - start;
        monitoringMetrics.lastDbCheckAt = new Date().toISOString();
        monitoringMetrics.dbStatus = monitoringMetrics.lastDbLatencyMs > 2000 ? 'degraded' : 'ok';

        const thresholdRes = await sql`SELECT value FROM settings WHERE key = 'minStockThreshold'`;
        const threshold = Number(thresholdRes[0]?.value || 5);
        lowStockProducts = await sql`
          SELECT id, name, stock_quantity as stock FROM products WHERE stock_quantity <= ${threshold} ORDER BY stock_quantity ASC LIMIT 20
        `;
      } catch (err: any) {
        monitoringMetrics.dbStatus = 'error';
      }
    }
    const mem = process.memoryUsage();
    res.json({
      uptimeSeconds: Math.round(process.uptime()),
      memory: {
        rssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
      },
      metrics: monitoringMetrics,
      alerts: alertsBuffer,
      lowStockProducts,
      webhookConfigured: Boolean(process.env.ALERT_WEBHOOK_URL && isSafeWebhookUrl(process.env.ALERT_WEBHOOK_URL)),
    });
  });

  app.post('/api/admin/monitoring/test-alert', authenticateToken, authorizeRole(['super_admin', 'manager']), (req: any, res) => {
    const alert = recordAlert('info', 'manual_test', `Test monitoring alert triggered by ${req.user.email}`, {
      triggeredBy: req.user.id,
    });
    res.json({ success: true, alert });
  });

  app.post('/api/admin/monitoring/alerts/:id/resolve', authenticateToken, authorizeRole(['super_admin', 'manager']), (req: any, res) => {
    const { id } = req.params;
    const target = alertsBuffer.find(a => a.id === id);
    if (!target) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    target.resolved = true;
    res.json({ success: true, alert: target });
  });

  const ALLOWED_ANALYTICS_EVENTS = new Set([
    'page_view', 'cta_click', 'add_to_cart', 'begin_checkout', 'order_complete', 'newsletter_subscribe'
  ]);
  const analyticsRateLimiter = createRateLimiter(5 * 60 * 1000, 120, 'analytics');

  app.post('/api/analytics/event', analyticsRateLimiter, async (req, res) => {
    try {
      const { event_name, page_path, label, metadata } = req.body || {};
      if (typeof event_name !== 'string' || !ALLOWED_ANALYTICS_EVENTS.has(event_name)) {
        return res.status(400).json({ error: 'Unsupported analytics event' });
      }
      if (!DB_URL) {
        return res.json({ success: true, stored: false });
      }
      const safePath = typeof page_path === 'string' ? page_path.slice(0, 255) : '/';
      const safeLabel = typeof label === 'string' ? label.slice(0, 255) : null;
      await sql`
        INSERT INTO analytics_events (event_name, page_path, label, metadata)
        VALUES (${event_name}, ${safePath}, ${safeLabel}, ${metadata ? JSON.stringify(metadata) : null})
      `;
      res.json({ success: true, stored: true });
    } catch {
      res.json({ success: false });
    }
  });

  app.get('/api/admin/analytics', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      const byEvent = await sql`
        SELECT event_name, COUNT(*)::int as count
        FROM analytics_events
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY event_name
        ORDER BY count DESC
      `;
      const topPages = await sql`
        SELECT page_path, COUNT(*)::int as views
        FROM analytics_events
        WHERE event_name = 'page_view' AND created_at >= NOW() - INTERVAL '7 days'
        GROUP BY page_path
        ORDER BY views DESC
        LIMIT 10
      `;
      res.json({ byEvent, topPages });
    } catch (error) {
      res.json({ byEvent: [], topPages: [] });
    }
  });

  app.get('/api/admin/accts', authenticateToken, authorizeRole(['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    console.log('GET /api/admin/accts - User:', req.user.id, 'Role:', req.user.role);
    try {
      const inflow = await sql`SELECT SUM(total_amount) as total FROM orders WHERE status = 'PAID' OR status = 'COMPLETED'`;
      const recentOrders = await sql`
        SELECT o.*, COALESCE(u.name, o.guest_name, 'Unknown Guest') as customer_name 
        FROM orders o 
        LEFT JOIN users u ON o.user_id = u.id 
        ORDER BY o.created_at DESC 
        LIMIT 50
      `;
      
      await logActivity(req.user.id, 'Viewed Accounts Dashboard');
      console.log('GET /api/admin/accts - Success');
      res.json({ totalInflow: inflow[0].total || 0, recentOrders });
    } catch (error: any) {
      console.error('Error fetching accounts:', error);
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock accounts data.');
        return res.json({ totalInflow: 0, recentOrders: [] });
      }
      res.status(500).json({ error: 'Failed to fetch accounts' });
    }
  });

  app.get('/api/admin/reports', authenticateToken, authorizeRole(['super_admin', 'accountant', 'manager']), async (req: any, res) => {
    const { period } = req.query;
    console.log('GET /api/admin/reports - Period:', period);
    try {
      let interval = '1 day';
      if (period === 'weekly') interval = '7 days';
      else if (period === 'monthly') interval = '1 month';
      else if (period === 'quarterly') interval = '3 months';
      else if (period === 'annually') interval = '1 year';

      const report = await sql`
        SELECT 
          COALESCE(SUM(total_amount), 0) as total_sales,
          COUNT(*) as total_orders,
          COALESCE(AVG(total_amount), 0) as average_order_value
        FROM orders 
        WHERE (status = 'PAID' OR status = 'COMPLETED')
        AND created_at >= NOW() - ${interval}::interval
      `;

      const salesOverTime = await sql`
        SELECT 
          DATE_TRUNC('day', created_at) as date,
          SUM(total_amount) as sales
        FROM orders
        WHERE (status = 'PAID' OR status = 'COMPLETED')
        AND created_at >= NOW() - ${interval}::interval
        GROUP BY 1
        ORDER BY 1 ASC
      `;

      res.json({ ...report[0], salesOverTime });
    } catch (error) {
      console.error('Error fetching reports:', error);
      res.status(500).json({ error: 'Failed to fetch reports' });
    }
  });

  app.get('/api/admin/roles', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      const roles = await sql`SELECT * FROM roles ORDER BY name ASC`;
      res.json(roles);
    } catch (error) {
      console.error('Error fetching roles:', error);
      res.status(500).json({ error: 'Failed to fetch roles' });
    }
  });

  app.post('/api/admin/roles', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      const { name, description } = req.body;
      if (!name) return res.status(400).json({ error: 'Role name is required' });
      
      const result = await sql`
        INSERT INTO roles (name, description)
        VALUES (${name.toLowerCase().replace(/\s+/g, '_')}, ${description})
        ON CONFLICT (name) DO NOTHING
        RETURNING *
      `;
      
      if (result.length === 0) {
        return res.status(400).json({ error: 'Role already exists' });
      }
      
      res.json(result[0]);
    } catch (error) {
      console.error('Error creating role:', error);
      res.status(500).json({ error: 'Failed to create role' });
    }
  });

  app.get('/api/admin/txns', authenticateToken, authorizeRole(['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    console.log('GET /api/admin/txns - User:', req.user.id, 'Role:', req.user.role);
    try {
      const transactions = await sql`
        SELECT t.*, o.order_type, o.order_number,
               COALESCE(u.name, o.guest_name, 'Unknown Guest') as customer_name,
               COALESCE(u.email, o.guest_email) as customer_email,
               COALESCE(u.contact_info, o.guest_contact) as customer_contact,
               s.name as staff_name,
               (SELECT json_agg(json_build_object(
                 'id', oi.id,
                 'product_id', oi.product_id,
                 'product_name', p.name,
                 'quantity', oi.quantity,
                 'price', oi.price_at_purchase
               )) FROM order_items oi 
               JOIN products p ON oi.product_id = p.id 
               WHERE oi.order_id = o.id) as items,
               (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) as items_count
        FROM transactions t
        JOIN orders o ON t.order_id = o.id
        LEFT JOIN users u ON o.user_id = u.id
        LEFT JOIN users s ON o.staff_id = s.id
        ORDER BY t.created_at DESC
        LIMIT 100
      `;
      
      await logActivity(req.user.id, 'Viewed Transactions');
      console.log('GET /api/admin/txns - Success, count:', transactions.length);
      res.json(transactions);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock transactions data.');
        return res.json([]);
      }
      console.error('Failed to fetch transactions:', error);
      res.status(500).json({ error: 'Failed to fetch transactions' });
    }
  });

  app.get('/api/admin/staff', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      
      const staff = await sql`
        SELECT u.id, u.email, u.name, u.role, u.contact_info, u.profile_image_url, u.staff_id,
               COALESCE(json_agg(d.name) FILTER (WHERE d.name IS NOT NULL), '[]') as departments
        FROM users u
        LEFT JOIN staff_departments sd ON u.id = sd.staff_id
        LEFT JOIN departments d ON sd.department_id = d.id
        WHERE u.role IN ('staff', 'super_admin', 'accountant', 'secretary', 'manager', 'counter_staff')
        GROUP BY u.id
      `;
      res.json(staff);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty staff list.');
        return res.json([]);
      }
      console.error('Fetch staff error:', error);
      res.status(500).json({ error: 'Failed to fetch staff' });
    }
  });

  app.get('/api/admin/users', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      
      const users = await sql`
        SELECT id, email, name, role, profile_image_url, created_at
        FROM users
        ORDER BY role, name
      `;
      res.json(users);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty users list.');
        return res.json([]);
      }
      console.error('Fetch users error:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.get('/api/admin/activities', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      
      const activities = await sql`
        SELECT a.*, u.name as user_name, u.email as user_email, u.role as user_role
        FROM activities a
        LEFT JOIN users u ON a.user_id = u.id
        ORDER BY a.created_at DESC 
        LIMIT 200
      `;
      res.json(activities);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty activities list.');
        return res.json([]);
      }
      console.error('Fetch activities error:', error);
      res.status(500).json({ error: 'Failed to fetch all activities', details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get('/api/admin/orders', authenticateToken, authorizeRole(['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      
      const userId = req.user.id;
      const userRole = req.user.role;

      let orders;
      if (userRole === 'super_admin' || userRole === 'accountant' || userRole === 'manager') {
        orders = await sql`
          SELECT o.*, 
                 json_agg(json_build_object(
                   'id', oi.id,
                   'product_name', p.name,
                   'quantity', oi.quantity,
                   'price', oi.price_at_purchase,
                   'department', d.name,
                   'customizations', oi.customizations
                 )) as items
          FROM orders o
          JOIN order_items oi ON o.id = oi.order_id
          JOIN products p ON oi.product_id = p.id
          JOIN departments d ON p.department_id = d.id
          GROUP BY o.id
          ORDER BY o.created_at DESC
        `;
      } else {
        orders = await sql`
          SELECT o.*, 
                 json_agg(json_build_object(
                   'id', oi.id,
                   'product_name', p.name,
                   'quantity', oi.quantity,
                   'price', oi.price_at_purchase,
                   'department', d.name,
                   'customizations', oi.customizations
                 )) as items
          FROM orders o
          JOIN order_items oi ON o.id = oi.order_id
          JOIN products p ON oi.product_id = p.id
          JOIN departments d ON p.department_id = d.id
          WHERE o.id IN (
            SELECT DISTINCT oi2.order_id
            FROM order_items oi2
            JOIN products p2 ON oi2.product_id = p2.id
            JOIN staff_departments sd ON p2.department_id = sd.department_id
            WHERE sd.staff_id = ${userId}
          )
          GROUP BY o.id
          ORDER BY o.created_at DESC
        `;
      }
      res.json(orders);
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning empty orders list.');
        return res.json([]);
      }
      console.error('Fetch orders error:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.put('/api/admin/orders/:id/delivery-status', authenticateToken, authorizeRole(['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { deliveryStatus } = req.body;
      
      if (!['Placed', 'Preparing', 'Out for Delivery', 'Delivered'].includes(deliveryStatus)) {
        return res.status(400).json({ error: 'Invalid delivery status' });
      }

      const updated = await sql`
        UPDATE orders SET delivery_status = ${deliveryStatus} WHERE id = ${Number(id)} RETURNING user_id
      `;

      // Emit room-scoped socket event for delivery status update
      const io = req.app.get('io');
      if (io) {
        io.to('admin_room').emit('deliveryStatusUpdate', { orderId: id, deliveryStatus });
        if (updated[0]?.user_id) {
          io.to(`user_${updated[0].user_id}`).emit('deliveryStatusUpdate', { orderId: id, deliveryStatus });
        }
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Update delivery status error:', error);
      res.status(500).json({ error: 'Failed to update delivery status' });
    }
  });

  app.put('/api/admin/orders/:id/status', authenticateToken, authorizeRole(['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      if (!['PLACED', 'PAID', 'IN_PROGRESS', 'READY', 'COMPLETED', 'CANCELLED', 'AWAITING_CONFIRMATION'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }

      const updated = await sql`
        UPDATE orders SET status = ${status} WHERE id = ${id} RETURNING user_id
      `;

      if (['PAID', 'COMPLETED', 'IN_PROGRESS', 'READY'].includes(status)) {
        await reduceStock(id);
      } else if (status === 'CANCELLED') {
        await restoreStock(id);
      }

      // Emit room-scoped socket event for order status update
      const io = req.app.get('io');
      if (io) {
        io.to('admin_room').emit('orderStatusUpdate', { orderId: id, status });
        if (updated[0]?.user_id) {
          io.to(`user_${updated[0].user_id}`).emit('orderStatusUpdate', { orderId: id, status });
        }
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Update order status error:', error);
      res.status(500).json({ error: 'Failed to update order status' });
    }
  });

  app.post('/api/admin/orders/:id/complete', authenticateToken, authorizeRole(['super_admin', 'staff', 'accountant', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      const { id } = req.params;
      
      const userId = req.user.id;
      const userRole = req.user.role;

      if (userRole !== 'super_admin' && userRole !== 'accountant' && userRole !== 'manager') {
        const hasPermission = await sql`
          SELECT 1 FROM order_items oi
          JOIN products p ON oi.product_id = p.id
          JOIN staff_departments sd ON p.department_id = sd.department_id
          WHERE oi.order_id = ${id} AND sd.staff_id = ${userId}
          LIMIT 1
        `;
        if (hasPermission.length === 0) {
          return res.status(403).json({ error: 'You do not have permission to update this order' });
        }
      }

      const updated = await sql`
        UPDATE orders 
        SET payment_status = 'COMPLETED', status = 'COMPLETED'
        WHERE id = ${id}
        RETURNING user_id
      `;

      // Use helper to reduce stock (handles duplicate prevention)
      await reduceStock(id);

      await logActivity(userId, 'Completed Order', { order_id: id });

      // Emit room-scoped socket event for order status update
      const io = req.app.get('io');
      if (io) {
        io.to('admin_room').emit('orderStatusUpdate', { orderId: id, status: 'COMPLETED' });
        if (updated[0]?.user_id) {
          io.to(`user_${updated[0].user_id}`).emit('orderStatusUpdate', { orderId: id, status: 'COMPLETED' });
        }
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Complete order error:', error);
      res.status(500).json({ error: 'Failed to complete order' });
    }
  });

  app.delete('/api/admin/orders/:id', authenticateToken, authorizeRole(['super_admin', 'accountant', 'manager']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const existing = await sql`SELECT user_id FROM orders WHERE id = ${id} LIMIT 1`;
      const orderOwnerId = existing[0]?.user_id;

      // Delete transactions first due to foreign key constraint
      await sql`DELETE FROM transactions WHERE order_id = ${id}`;
      
      // Restore stock correctly using the flag
      await restoreStock(id);

      // order_items will be deleted automatically due to ON DELETE CASCADE
      await sql`DELETE FROM orders WHERE id = ${id}`;

      await logActivity(userId, 'Deleted Order', { order_id: id });

      // Emit room-scoped socket event for order deletion
      const io = req.app.get('io');
      if (io) {
        io.to('admin_room').emit('orderDeleted', id);
        io.to('admin_room').emit('orderStatusUpdate', { orderId: id, status: 'DELETED' });
        if (orderOwnerId) {
          io.to(`user_${orderOwnerId}`).emit('orderStatusUpdate', { orderId: id, status: 'DELETED' });
        }
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Delete order error:', error);
      res.status(500).json({ error: 'Failed to delete order' });
    }
  });

  app.get('/api/admin/staff/:id/activities', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req, res) => {
    try {
      const { id } = req.params;
      
      const activities = await sql`
        SELECT * FROM activities 
        WHERE user_id = ${id} 
        ORDER BY created_at DESC 
        LIMIT 100
      `;
      res.json(activities);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch activities' });
    }
  });

  app.post('/api/admin/staff', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const { email, password, name, role, contact_info, profile_image_url, staff_id, department_ids } = req.body;
      console.log('Creating staff account for:', email);
      
      const hashedPassword = await bcrypt.hash(password, 10);
      
      const userRes = await sql`
        INSERT INTO users (email, password_hash, name, role, contact_info, profile_image_url, staff_id)
        VALUES (${email}, ${hashedPassword}, ${name}, ${role || 'staff'}, ${contact_info}, ${profile_image_url}, ${staff_id})
        RETURNING id
      `;
      const newStaffId = userRes[0].id;

      if (department_ids && Array.isArray(department_ids) && department_ids.length > 0) {
        for (const deptName of department_ids) {
          const deptRes = await sql`SELECT id FROM departments WHERE name = ${deptName}`;
          if (deptRes.length > 0) {
            await sql`
              INSERT INTO staff_departments (staff_id, department_id)
              VALUES (${newStaffId}, ${deptRes[0].id})
            `;
          }
        }
      }

      await logActivity(req.user.id, 'Created Staff Profile', { staff_name: name, role });
      res.json({ success: true });
    } catch (error) {
      console.error('Create staff error:', error);
      res.status(500).json({ error: 'Failed to create staff account', details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put('/api/admin/staff/:id', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { name, role, contact_info, profile_image_url, staff_id, department_ids } = req.body;
      
      
      // Prevent changing the role of the primary super_admin
      const userToUpdate = await sql`SELECT email FROM users WHERE id = ${id}`;
      if (userToUpdate.length > 0 && userToUpdate[0].email === 'harristotle84@gmail.com' && role !== 'super_admin') {
        return res.status(400).json({ error: 'Cannot change the role of the primary super_admin' });
      }

      // Update user basic info
      await sql`
        UPDATE users 
        SET name = ${name}, 
            role = ${role}, 
            contact_info = ${contact_info}, 
            profile_image_url = ${profile_image_url}, 
            staff_id = ${staff_id}
        WHERE id = ${id} AND role IN ('staff', 'super_admin', 'accountant', 'secretary')
      `;

      // Update departments
      // First, clear existing assignments
      await sql`DELETE FROM staff_departments WHERE staff_id = ${id}`;

      // Then, add new ones
      if (department_ids && Array.isArray(department_ids) && department_ids.length > 0) {
        for (const deptName of department_ids) {
          const deptRes = await sql`SELECT id FROM departments WHERE name = ${deptName}`;
          if (deptRes.length > 0) {
            await sql`
              INSERT INTO staff_departments (staff_id, department_id)
              VALUES (${id}, ${deptRes[0].id})
            `;
          }
        }
      }

      await logActivity(req.user.id, 'Updated Staff Profile', { staff_id: id, name, role });
      res.json({ success: true });
    } catch (error) {
      console.error('Update staff error:', error);
      res.status(500).json({ error: 'Failed to update staff account' });
    }
  });

  app.delete('/api/admin/staff/:id', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const { id } = req.params;
      
      
      // Prevent deleting the last super_admin or oneself
      if (req.user.id === parseInt(id)) {
        return res.status(400).json({ error: 'Cannot delete your own account' });
      }

      // Prevent deleting the primary super_admin
      const userToDelete = await sql`SELECT email FROM users WHERE id = ${id}`;
      if (userToDelete.length > 0 && userToDelete[0].email === 'harristotle84@gmail.com') {
        return res.status(400).json({ error: 'Cannot delete the primary super_admin account' });
      }
      
      await sql`DELETE FROM users WHERE id = ${id} AND role IN ('staff', 'super_admin', 'accountant', 'secretary', 'manager', 'counter_staff')`;
      await logActivity(req.user.id, 'Deleted Staff Profile', { staff_id: id });
      res.json({ success: true });
    } catch (error) {
      console.error('Delete staff error:', error);
      res.status(500).json({ error: 'Failed to delete staff account' });
    }
  });

  async function resolveAuthoritativeOrderItems(items: any[]) {
    if (!Array.isArray(items) || items.length === 0) {
      return { error: 'Order must contain at least one item.', status: 400 };
    }
    const verifiedItems: Array<{ id: any; quantity: number; unitPrice: number; customizations: any }> = [];
    let subtotal = 0;

    for (const item of items) {
      const qty = Number(item?.quantity);
      if (!item?.id || !Number.isInteger(qty) || qty < 1 || qty > 1000) {
        return { error: 'Each order item requires a valid integer quantity.', status: 400 };
      }
      const productRows = await sql`
        SELECT id, name, price, stock_quantity, option_price_modifiers
        FROM products WHERE id = ${item.id}
      `;
      if (productRows.length === 0) {
        return { error: `Product ${item.id} not found`, status: 404 };
      }
      const product = productRows[0];
      if (Number(product.stock_quantity) < qty) {
        return { error: `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}`, status: 400 };
      }
      let unitPrice = Number(product.price);
      const modifiers = product.option_price_modifiers;
      if (modifiers && typeof modifiers === 'object' && item.customizations && typeof item.customizations === 'object') {
        for (const [optKey, optVal] of Object.entries(item.customizations)) {
          const modVal = modifiers?.[optKey]?.[String(optVal)];
          if (typeof modVal === 'number' && Number.isFinite(modVal) && modVal >= 0) {
            unitPrice += modVal;
          }
        }
      }
      subtotal += unitPrice * qty;
      verifiedItems.push({
        id: product.id,
        quantity: qty,
        unitPrice: Number(unitPrice.toFixed(2)),
        customizations: item.customizations || null,
      });
    }

    const serverTotal = Number((subtotal * 1.05).toFixed(2));
    return { verifiedItems, serverTotal };
  }

  // Order Routes
  app.post('/api/orders', authenticateToken, async (req: any, res) => {
    try {
      const { items, order_type, payment_method, payment_reference, payment_status, guest_name, guest_email, guest_contact, delivery_address } = req.body;

      const resolved = await resolveAuthoritativeOrderItems(items);
      if ('error' in resolved) {
        return res.status(resolved.status || 400).json({ error: resolved.error });
      }
      const { verifiedItems, serverTotal } = resolved;

      const isStaff = STAFF_ROLES.includes(req.user.role);
      const staffId = isStaff ? req.user.id : null;
      const userId = isStaff ? null : req.user.id;
      
      let initialStatus = 'PLACED';
      if (isStaff && (payment_status?.toUpperCase() === 'PAID' || payment_status?.toUpperCase() === 'COMPLETED')) {
        initialStatus = 'PAID';
      } else if (!isStaff && (payment_method === 'card' || payment_method === 'transfer')) {
        initialStatus = 'AWAITING_CONFIRMATION';
      } else if (payment_status?.toUpperCase() === 'PAID') {
        initialStatus = 'PAID';
      }

      const orderResult = await sql`
        INSERT INTO orders (user_id, staff_id, total_amount, order_type, payment_method, payment_reference, payment_status, guest_name, guest_email, guest_contact, status, delivery_address)
        VALUES (${userId}, ${staffId}, ${serverTotal}, ${order_type}, ${payment_method || 'card'}, ${payment_reference || null}, ${payment_status || 'PENDING'}, ${guest_name || null}, ${guest_email || null}, ${guest_contact || null}, ${initialStatus}, ${delivery_address || null})
        RETURNING id
      `;
      const orderId = orderResult[0].id;
      const orderNumber = generateOrderNumber();
      await sql`UPDATE orders SET order_number = ${orderNumber} WHERE id = ${orderId}`;
      const finalOrderNumber = orderNumber;
      
      const fullOrder = await sql`SELECT * FROM orders WHERE id = ${orderId}`;

      const logUserId = isStaff ? req.user.id : (userId || req.user.id);
      await logActivity(logUserId, 'Placed Order', { order_id: orderId, order_number: finalOrderNumber, total_amount: serverTotal });

      for (const item of verifiedItems) {
        await sql`
          INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase, customizations)
          VALUES (${orderId}, ${item.id}, ${item.quantity}, ${item.unitPrice}, ${item.customizations ? JSON.stringify(item.customizations) : null})
        `;
      }

      const transactionResult = await sql`
        INSERT INTO transactions (order_id, amount, payment_reference, payment_method)
        VALUES (${orderId}, ${serverTotal}, ${payment_reference || null}, ${payment_method || 'card'})
        RETURNING *
      `;

      // Room-scoped socket events: PII and transactions go only to admin_room, lightweight update to owner
      if (io) {
        io.to('admin_room').emit('orderAdded', fullOrder[0]);
        io.to('admin_room').emit('transactionAdded', transactionResult[0]);
        if (userId) {
          io.to(`user_${userId}`).emit('orderStatusUpdate', { orderId, status: initialStatus });
        }
      }

      if (initialStatus === 'PAID' || (initialStatus === 'AWAITING_CONFIRMATION' && payment_method === 'card')) {
        await reduceStock(orderId);
      }

      res.json({ success: true, orderId, orderNumber: finalOrderNumber, totalAmount: serverTotal });
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock success.');
        return res.json({ success: true, orderId: 'mock-order-id', orderNumber: 'MOCK-1234' });
      }
      console.error('Order error:', error);
      res.status(500).json({ error: 'Failed to place order' });
    }
  });

  app.post('/api/guest-orders', publicFormRateLimiter, async (req: any, res) => {
    try {
      if (hasSpamTrapTriggered(req.body)) {
        return res.status(400).json({ error: 'Invalid submission detected' });
      }
      const { items, order_type, guest_name, guest_email, guest_contact, payment_method, payment_reference, payment_status, delivery_address } = req.body;
      if (!guest_name || typeof guest_name !== 'string' || guest_name.trim().length < 2) {
        return res.status(400).json({ error: 'Guest name is required' });
      }
      if (!isValidEmail(guest_email)) {
        return res.status(400).json({ error: 'Valid email address is required' });
      }
      if (!guest_contact || typeof guest_contact !== 'string' || guest_contact.trim().length < 6) {
        return res.status(400).json({ error: 'Valid contact phone number is required' });
      }

      const resolved = await resolveAuthoritativeOrderItems(items);
      if ('error' in resolved) {
        return res.status(resolved.status || 400).json({ error: resolved.error });
      }
      const { verifiedItems, serverTotal } = resolved;

      let initialStatus = 'PLACED';
      if (payment_method === 'card' || payment_method === 'transfer') {
        initialStatus = 'AWAITING_CONFIRMATION';
      } else if (payment_status?.toUpperCase() === 'PAID' || payment_status?.toUpperCase() === 'COMPLETED') {
        initialStatus = 'PAID';
      }
      
      const orderResult = await sql`
        INSERT INTO orders (guest_name, guest_email, guest_contact, total_amount, order_type, payment_method, payment_reference, payment_status, status, delivery_address)
        VALUES (${guest_name.trim()}, ${guest_email.trim().toLowerCase()}, ${guest_contact.trim()}, ${serverTotal}, ${order_type}, ${payment_method || 'card'}, ${payment_reference || null}, ${payment_status || 'PENDING'}, ${initialStatus}, ${delivery_address || null})
        RETURNING id
      `;
      const orderId = orderResult[0].id;
      const orderNumber = generateOrderNumber();
      await sql`UPDATE orders SET order_number = ${orderNumber} WHERE id = ${orderId}`;
      const finalOrderNumber = orderNumber;

      for (const item of verifiedItems) {
        await sql`
          INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase, customizations)
          VALUES (${orderId}, ${item.id}, ${item.quantity}, ${item.unitPrice}, ${item.customizations ? JSON.stringify(item.customizations) : null})
        `;
      }

      const transactionResult = await sql`
        INSERT INTO transactions (order_id, amount, payment_reference, payment_method)
        VALUES (${orderId}, ${serverTotal}, ${payment_reference || null}, ${payment_method || 'card'})
        RETURNING *
      `;

      // Emit socket event ONLY to authenticated admin room
      if (io) {
        io.to('admin_room').emit('newOrder', { orderId, status: initialStatus });
        io.to('admin_room').emit('transactionAdded', transactionResult[0]);
      }

      if (initialStatus === 'PAID' || (initialStatus === 'AWAITING_CONFIRMATION' && payment_method === 'card')) {
        await reduceStock(orderId);
      }

      res.json({ success: true, orderId, orderNumber: finalOrderNumber, totalAmount: serverTotal });
    } catch (error: any) {
      if (error.message?.includes('data transfer quota')) {
        console.warn('Database quota exceeded, returning mock success.');
        return res.json({ success: true, orderId: 'mock-order-id', orderNumber: 'MOCK-1234' });
      }
      console.error('Guest order error:', error);
      res.status(500).json({ error: 'Failed to place guest order' });
    }
  });

  app.post('/api/departments', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ error: 'Name is required' });

      console.log('Adding department:', name);
      
      const result = await sql`INSERT INTO departments (name) VALUES (${name}) RETURNING *`;
      await logActivity(req.user.id, 'Added Department', { department_name: name });
      res.json(result[0]);
    } catch (error) {
      console.error('Add department error:', error);
      res.status(500).json({ error: 'Failed to add department', details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete('/api/departments/:name', authenticateToken, authorizeRole(['super_admin', 'manager']), async (req: any, res) => {
    try {
      const { name } = req.params;
      
      await sql`DELETE FROM departments WHERE name = ${name}`;
      await logActivity(req.user.id, 'Deleted Department', { department_name: name });
      res.json({ success: true });
    } catch (error) {
      console.error('Delete department error:', error);
      res.status(500).json({ error: 'Failed to delete department' });
    }
  });

  app.post('/api/products', authenticateToken, authorizeRole(['super_admin', 'staff', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      const { name, price, original_price, discount_percentage, image_url, department_name, stock_quantity, description, options, optionPriceModifiers, gallery, optionImages } = req.body;
      console.log('Adding product:', name, 'to department:', department_name);
      if (!name || !price || !department_name) {
        return res.status(400).json({ error: 'Name, price, and department are required' });
      }

      
      const deptRes = await sql`SELECT id FROM departments WHERE name = ${department_name}`;
      if (deptRes.length === 0) {
        console.warn('Department not found:', department_name);
        return res.status(400).json({ error: 'Department not found' });
      }
      
      const department_id = deptRes[0].id;
      const finalStock = stock_quantity !== undefined ? stock_quantity : 100;
      
      const result = await sql`
        INSERT INTO products (name, price, original_price, discount_percentage, image_url, stock_quantity, department_id, description, options, option_price_modifiers, gallery, option_images) 
        VALUES (${name}, ${price}, ${original_price || null}, ${discount_percentage || null}, ${image_url}, ${finalStock}, ${department_id}, ${description || null}, ${options ? JSON.stringify(options) : null}, ${optionPriceModifiers ? JSON.stringify(optionPriceModifiers) : null}, ${gallery ? JSON.stringify(gallery) : null}, ${optionImages ? JSON.stringify(optionImages) : null}) 
        RETURNING *
      `;
      const io = req.app.get('io');
      io.emit('productAdded', result[0]);
      await logActivity(req.user.id, 'Added Product', { product_name: name, price });
      res.json(result[0]);
    } catch (error) {
      console.error('Add product error:', error);
      res.status(500).json({ error: 'Failed to add product', details: error instanceof Error ? error.message : String(error) });
    }
  });

  const upload = multer({ storage: multer.memoryStorage() });
  app.post('/api/upload', authenticateToken, authorizeRole(['super_admin', 'staff', 'secretary', 'manager', 'counter_staff']), upload.array('images', 10), async (req: any, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
      }
      const files = req.files as Express.Multer.File[];
      const urls = files.map(file => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`);
      res.json({ urls });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Failed to upload images' });
    }
  });

  app.delete('/api/products/:id', authenticateToken, authorizeRole(['super_admin', 'staff', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      const { id } = req.params;
      
      await sql`DELETE FROM products WHERE id = ${id}`;
      const io = req.app.get('io');
      if (io) {
        io.emit('productDeleted', id);
      }
      await logActivity(req.user.id, 'Deleted Product', { product_id: id });

      res.json({ success: true });
    } catch (error) {
      console.error('Delete product error:', error);
      res.status(500).json({ error: 'Failed to delete product' });
    }
  });

  app.put('/api/products/:id', authenticateToken, authorizeRole(['super_admin', 'staff', 'secretary', 'manager', 'counter_staff']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { name, price, original_price, discount_percentage, image_url, department_name, stock_quantity, description, options, optionPriceModifiers, gallery, optionImages } = req.body;
      
      if (!name || !price || !department_name) {
        return res.status(400).json({ error: 'Name, price, and department are required' });
      }

      
      const deptRes = await sql`SELECT id FROM departments WHERE name = ${department_name}`;
      if (deptRes.length === 0) {
        return res.status(400).json({ error: 'Department not found' });
      }
      
      const department_id = deptRes[0].id;
      const finalStock = stock_quantity !== undefined ? stock_quantity : 100;
      
      const result = await sql`
        UPDATE products 
        SET name = ${name}, price = ${price}, original_price = ${original_price || null}, discount_percentage = ${discount_percentage || null}, image_url = ${image_url}, stock_quantity = ${finalStock}, department_id = ${department_id}, description = ${description || null}, options = ${options ? JSON.stringify(options) : null}, option_price_modifiers = ${optionPriceModifiers ? JSON.stringify(optionPriceModifiers) : null}, gallery = ${gallery ? JSON.stringify(gallery) : null}, option_images = ${optionImages ? JSON.stringify(optionImages) : null}
        WHERE id = ${id} 
        RETURNING *
      `;
      const io = req.app.get('io');
      io.emit('productUpdated', result[0]);
      await logActivity(req.user.id, 'Updated Product', { product_name: name, product_id: id });
      
      if (result.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }
      
      res.json(result[0]);
    } catch (error) {
      console.error('Update product error:', error);
      res.status(500).json({ error: 'Failed to update product' });
    }
  });

  // Feedback Routes
  app.get('/api/feedback/:productId', async (req, res) => {
    const { productId } = req.params;
    console.log(`GET /api/feedback/${productId} called`);
    try {
      if (!productId || productId === 'undefined') {
        console.warn('Invalid productId received in feedback fetch');
        return res.json([]);
      }
      const feedback = await sql`
        SELECT f.*, u.name as user_name 
        FROM feedback f 
        LEFT JOIN users u ON f.user_id = u.id 
        WHERE f.product_id = ${productId} 
        ORDER BY f.created_at DESC
      `;
      console.log(`Successfully fetched ${feedback.length} feedback items for product ${productId}`);
      res.json(feedback);
    } catch (error: any) {
      console.error(`Error fetching feedback for product ${productId}:`, error);
      res.status(500).json({ error: 'Failed to fetch feedback', details: error.message });
    }
  });

  app.post('/api/feedback', publicFormRateLimiter, async (req: any, res) => {
    try {
      if (hasSpamTrapTriggered(req.body)) {
        return res.status(400).json({ error: 'Invalid submission detected' });
      }
      const { product_id, guest_name, rating, comment } = req.body;
      const parsedRating = Number(rating);
      if (!product_id || !Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({ error: 'Product ID and valid rating (1-5) are required' });
      }
      if (typeof comment !== 'string' || comment.trim().length < 2 || comment.trim().length > 2000) {
        return res.status(400).json({ error: 'Feedback comment must be between 2 and 2000 characters' });
      }

      // Extract user identity strictly from verified JWT token, never trusting client-supplied user_id
      let verifiedUserId: number | null = null;
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      if (token) {
        try {
          const decoded: any = jwt.verify(token, JWT_SECRET);
          verifiedUserId = decoded.id;
        } catch {
          return res.status(401).json({ error: 'Invalid authentication token' });
        }
      }

      const safeGuestName = !verifiedUserId
        ? (typeof guest_name === 'string' && guest_name.trim() ? guest_name.trim().slice(0, 100) : 'Guest Shopper')
        : null;

      const result = await sql`
        INSERT INTO feedback (product_id, user_id, guest_name, rating, comment)
        VALUES (${product_id}, ${verifiedUserId}, ${safeGuestName}, ${parsedRating}, ${comment.trim()})
        RETURNING *
      `;
      res.json(result[0]);
    } catch (error: any) {
      console.error('Feedback submission error:', error);
      res.status(500).json({ error: 'Failed to submit feedback', details: error.message });
    }
  });

  app.put('/api/products/:id/stock', authenticateToken, authorizeRole(['super_admin', 'staff', 'secretary', 'manager', 'counter_staff']), async (req, res) => {
    try {
      const { id } = req.params;
      const { stock_quantity } = req.body;
      
      if (stock_quantity === undefined) {
        return res.status(400).json({ error: 'Stock quantity is required' });
      }

      
      const result = await sql`
        UPDATE products 
        SET stock_quantity = ${stock_quantity} 
        WHERE id = ${id} 
        RETURNING *
      `;
      
      if (result.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }

      // Emit socket event for real-time stock update
      const io = (req as any).app.get('io');
      if (io) {
        const productWithDept = await sql`SELECT p.*, d.name as department FROM products p JOIN departments d ON p.department_id = d.id WHERE p.id = ${id}`;
        if (productWithDept.length > 0) {
          io.emit('productUpdated', productWithDept[0]);
        }
      }
      
      res.json(result[0]);
    } catch (error) {
      console.error('Update stock error:', error);
      res.status(500).json({ error: 'Failed to update stock' });
    }
  });

  app.post('/api/newsletter', publicFormRateLimiter, async (req, res) => {
    try {
      if (hasSpamTrapTriggered(req.body)) {
        return res.status(400).json({ error: 'Invalid submission detected' });
      }
      const { email } = req.body;
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const normalizedEmail = email.trim().toLowerCase();
      await sql`INSERT INTO newsletter_subscribers (email) VALUES (${normalizedEmail}) ON CONFLICT (email) DO NOTHING`;
      res.json({ success: true });
    } catch (error) {
      console.error('Newsletter error:', error);
      res.status(500).json({ error: 'Failed to subscribe' });
    }
  });

  app.post('/api/seed-more', authenticateToken, authorizeRole(['super_admin']), async (req: any, res) => {
    try {
      const departments = [
        'Bakery', 'Dairy', 'Fruits', 'Vegetables', 'Snacks', 
        'Beverages', 'Frozen Foods', 'Meat', 'Seafood', 'Household'
      ];

      // Batch insert departments
      await sql`INSERT INTO departments (name) SELECT * FROM UNNEST(${departments}::text[]) AS name ON CONFLICT (name) DO NOTHING`;
      
      // Get all department IDs
      const deptRes = await sql`SELECT id, name FROM departments WHERE name = ANY(${departments})`;
      const deptMap = new Map(deptRes.map((d: any) => [d.name, d.id]));

      // Batch insert products (without relying on dropped products_name_key constraint)
      for (const deptName of departments) {
        const deptId = deptMap.get(deptName);
        const existingInDept = await sql`SELECT LOWER(name) AS lname FROM products WHERE department_id = ${deptId}`;
        const existingSet = new Set(existingInDept.map((r: any) => r.lname));
        for (let i = 1; i <= 25; i++) {
          const productName = `${deptName} Item ${i}`;
          if (!existingSet.has(productName.toLowerCase())) {
            const price = Math.floor(Math.random() * 50) + 1;
            const description = `Description for ${productName}`;
            await sql`INSERT INTO products (name, price, stock_quantity, department_id, description) 
                      VALUES (${productName}, ${price}, 100, ${deptId}, ${description})`;
          }
        }
      }
      
      res.json({ success: true, message: 'Added 10 departments and 250 products' });
    } catch (error) {
      console.error('Seed error:', error);
      res.status(500).json({ error: 'Failed to seed', details: error instanceof Error ? error.message : String(error) });
    }
  });

  // SEO Crawling Routes
  app.get('/robots.txt', (req, res) => {
    const proto = (req.headers['x-forwarded-proto'] as string || req.protocol || 'https').split(',')[0].trim();
    const host = req.get('host');
    const origin = APP_URL ? APP_URL.replace(/\/$/, '') : (host ? `${proto}://${host}` : '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nAllow: /privacy\nAllow: /terms\nDisallow: /api/\nDisallow: /admin\nDisallow: /profile\n\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const proto = (req.headers['x-forwarded-proto'] as string || req.protocol || 'https').split(',')[0].trim();
    const host = req.get('host');
    const origin = APP_URL ? APP_URL.replace(/\/$/, '') : (host ? `${proto}://${host}` : 'https://zenithcentre.example');
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${origin}/privacy</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>${origin}/terms</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
</urlset>`);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL && !process.env.ZENITH_TEST) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { 
          middlewareMode: true,
          hmr: false
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.error('Failed to initialize Vite middleware:', e);
    }
  } else if (!process.env.VERCEL && !process.env.ZENITH_TEST) {
    // Only serve static files if NOT on Vercel (Vercel handles static files itself)
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      maxAge: '1d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
    }));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (!process.env.VERCEL && !process.env.ZENITH_TEST) {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://0.0.0.0:${PORT}`);
      console.log(`APP_URL: ${APP_URL}`);
      console.log(`NODE_ENV: ${process.env.NODE_ENV}`);
    });
  }

export { app, httpServer, io, isValidEmail, isSafeWebhookUrl, getAllowedOAuthRedirectUris, getAllowedOrigins, JWT_SECRET };
export default app;

