import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

font_path = None
for fp in ['/System/Library/Fonts/Helvetica.ttc', '/System/Library/Fonts/Monaco.ttf', '/System/Library/Fonts/Supplemental/Arial.ttf']:
    if os.path.exists(fp):
        font_path = fp
        break

if font_path:
    font_main = ImageFont.truetype(font_path, 20)
    font_bold = ImageFont.truetype(font_path, 22)
    font_header = ImageFont.truetype(font_path, 26)
else:
    font_main = ImageFont.load_default()
    font_bold = ImageFont.load_default()
    font_header = ImageFont.load_default()

samples_data = {
    'sample_04_restaurant.png': {
        'header': ['BISTRO BELLA ITALIA', '123 Roma Street', 'Date: 2026-04-12'],
        'items': [('1x Pasta Carbonara', '$18.50'), ('1x Tiramisu', '$8.50'), ('1x Espresso', '$4.00')],
        'totals': [('Subtotal:', '$31.00'), ('Tax (8%):', '$0.32'), ('Total:', '$31.32')],
        'footer': 'Currency: USD'
    },
    'sample_05_gas_station.png': {
        'header': ['SPEEDY GAS & MART', '88 Highway Blvd', 'Date: 2026-04-14'],
        'items': [('1x Gasoline 12.5 gal', '$42.50'), ('1x Energy Drink', '$3.00')],
        'totals': [('Subtotal:', '$45.50'), ('Tax (0%):', '$0.00'), ('Total:', '$45.50')],
        'footer': 'Currency: USD'
    },
    'sample_06_hardware.png': {
        'header': ['CITY HARDWARE STORE', '404 Builder Lane', 'Date: 2026-04-15'],
        'items': [('1x Hammer 16oz', '$14.99'), ('1x Box Screws 100ct', '$6.50')],
        'totals': [('Subtotal:', '$21.49'), ('Tax (8%):', '$1.72'), ('Total:', '$23.21')],
        'footer': 'Currency: USD'
    },
    'sample_07_medical.png': {
        'header': ['METRO HEALTH CLINIC', '500 Health Care Plaza', 'Date: 2026-04-18'],
        'items': [('1x Consultation Fee', '$75.00'), ('1x Lab Diagnostics', '$45.00')],
        'totals': [('Subtotal:', '$120.00'), ('Tax (0%):', '$0.00'), ('Total:', '$120.00')],
        'footer': 'Currency: USD'
    },
    'sample_08_hotel.png': {
        'header': ['GRAND PALACE HOTEL', '100 Luxury Way', 'Date: 2026-04-20'],
        'items': [('1x Deluxe Room Night', '$165.00'), ('1x Room Service', '$31.00')],
        'totals': [('Subtotal:', '$196.00'), ('Tax (12%):', '$21.00'), ('Total:', '$196.00')],
        'footer': 'Currency: USD'
    },
    'sample_09_taxi.png': {
        'header': ['CITY CAB SERVICE', 'Date: 2026-04-22'],
        'items': [('1x Airport Transfer', '$35.00'), ('1x Toll Fee', '$4.50')],
        'totals': [('Subtotal:', '$39.50'), ('Tax (0%):', '$0.00'), ('Total:', '$39.50')],
        'footer': 'Currency: USD'
    },
    'sample_10_supermarket.png': {
        'header': ['FRESH FOODS MARKET', '200 Grocery Ave', 'Date: 2026-04-25'],
        'items': [('1x Organic Apples 3lb', '$5.99'), ('1x Almond Milk 64oz', '$3.49')],
        'totals': [('Subtotal:', '$9.48'), ('Tax (5%):', '$0.47'), ('Total:', '$9.95')],
        'footer': 'Currency: USD'
    },
    'sample_11_bookstore.png': {
        'header': ['CORNER BOOKSHOP', '303 Library Street', 'Date: 2026-04-28'],
        'items': [('1x Python Guide', '$29.99'), ('1x Notebook Hardcover', '$4.99')],
        'totals': [('Subtotal:', '$34.98'), ('Tax (8%):', '$2.80'), ('Total:', '$37.78')],
        'footer': 'Currency: USD'
    },
    'sample_12_coffee_shop.png': {
        'header': ['JAVA CENTRAL CAFETERIA', '101 Coffee Lane', 'Date: 2026-05-01'],
        'items': [('1x Large Oat Latte', '$5.50'), ('1x Blueberry Muffin', '$3.75')],
        'totals': [('Subtotal:', '$9.25'), ('Tax (8%):', '$0.74'), ('Total:', '$9.99')],
        'footer': 'Currency: USD'
    },
    'sample_13_auto_repair.png': {
        'header': ['APEX AUTO SERVICE', '123 Motor Way', 'Date: 2026-05-05'],
        'items': [('1x Synthetic Oil Change', '$49.99'), ('1x Tire Rotation', '$20.00')],
        'totals': [('Subtotal:', '$69.99'), ('Tax (8%):', '$5.60'), ('Total:', '$75.59')],
        'footer': 'Currency: USD'
    },
    'sample_14_office_depot.png': {
        'header': ['OFFICE DEPOT HUB', '505 Business Pkwy', 'Date: 2026-05-08'],
        'items': [('1x Printer Paper 500s', '$8.99'), ('1x Gel Pens Pack 10ct', '$5.49')],
        'totals': [('Subtotal:', '$14.48'), ('Tax (8%):', '$1.16'), ('Total:', '$15.64')],
        'footer': 'Currency: USD'
    },
    'sample_15_electronics.png': {
        'header': ['MEGA BYTE ELECTRONICS', '909 Tech Blvd', 'Date: 2026-05-10'],
        'items': [('1x HDMI Cable 6ft', '$12.99'), ('1x USB Flash Drive 64GB', '$15.99')],
        'totals': [('Subtotal:', '$28.98'), ('Tax (8%):', '$2.32'), ('Total:', '$31.30')],
        'footer': 'Currency: USD'
    }
}

def render_sample(filename, data):
    img = Image.new('RGB', (750, 950), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    y = 40
    
    # Render header
    for line in data['header']:
        draw.text((40, y), line, fill=(0, 0, 0), font=font_header if y == 40 else font_main)
        y += 34
        
    y += 10
    draw.line([(40, y), (710, y)], fill=(180, 180, 180), width=2)
    y += 20
    
    # Render items in two explicit columns
    for desc, amt in data['items']:
        draw.text((40, y), desc, fill=(30, 30, 30), font=font_main)
        draw.text((520, y), amt, fill=(30, 30, 30), font=font_main)
        y += 34
        
    y += 10
    draw.line([(40, y), (710, y)], fill=(180, 180, 180), width=2)
    y += 20
    
    # Render totals in two explicit columns
    for label, val in data['totals']:
        f = font_bold if label == 'Total:' else font_main
        color = (0, 0, 0) if label == 'Total:' else (40, 40, 40)
        draw.text((40, y), label, fill=color, font=f)
        draw.text((520, y), val, fill=color, font=f)
        y += 36
        
    y += 15
    draw.text((40, y), data['footer'], fill=(80, 80, 80), font=font_main)
    
    out_path = backend_dir / "samples" / filename
    img.save(out_path)

def main():
    for fn, d in samples_data.items():
        render_sample(fn, d)
    print("[+] Successfully re-rendered all sample images with explicit two-column layout!")

if __name__ == "__main__":
    main()
