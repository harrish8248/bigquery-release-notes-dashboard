import os
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML (Atom feed format)
        root = ET.fromstring(response.content)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        
        for entry in root.findall('atom:entry', ns):
            title_el = entry.find('atom:title', ns)
            date_str = title_el.text if title_el is not None else "Unknown Date"
            
            link_el = entry.find("atom:link[@rel='alternate']", ns)
            if link_el is None:
                link_el = entry.find("atom:link", ns)
            link_url = link_el.attrib.get('href', '') if link_el is not None else ''
            
            content_el = entry.find('atom:content', ns)
            content_html = content_el.text or "" if content_el is not None else ""
                
            # Parse HTML content into separate updates
            soup = BeautifulSoup(content_html, 'html.parser')
            
            current_type = "Update"
            current_content_parts = []
            entry_updates = []
            
            # BeautifulSoup contents are the direct children elements and text nodes
            for child in soup.contents:
                # If we encounter a heading, it signifies the start of a new specific update
                if child.name in ['h3', 'h4', 'h2']:
                    if current_content_parts:
                        html_str = "".join(str(c) for c in current_content_parts).strip()
                        if html_str:
                            text_str = BeautifulSoup(html_str, 'html.parser').get_text(separator=' ').strip()
                            entry_updates.append({
                                'type': current_type,
                                'content_html': html_str,
                                'content_text': text_str
                            })
                    current_type = child.get_text().strip()
                    current_content_parts = []
                else:
                    current_content_parts.append(child)
            
            # Append the last accumulated update block
            if current_content_parts:
                html_str = "".join(str(c) for c in current_content_parts).strip()
                if html_str:
                    text_str = BeautifulSoup(html_str, 'html.parser').get_text(separator=' ').strip()
                    entry_updates.append({
                        'type': current_type,
                        'content_html': html_str,
                        'content_text': text_str
                    })
                    
            # Fallback if no updates were extracted but HTML was present
            if not entry_updates and content_html.strip():
                text_str = BeautifulSoup(content_html, 'html.parser').get_text(separator=' ').strip()
                entry_updates.append({
                    'type': 'Update',
                    'content_html': content_html,
                    'content_text': text_str
                })
                
            for idx, update in enumerate(entry_updates):
                # Unique ID for UI selection
                update_id = f"{date_str.replace(' ', '_').replace(',', '')}_{idx}"
                entries.append({
                    'id': update_id,
                    'date': date_str,
                    'link': link_url,
                    'type': update['type'],
                    'content_html': update['content_html'],
                    'content_text': update['content_text']
                })
                
        return entries, None
    except Exception as e:
        import traceback
        traceback.print_exc()
        return [], str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    entries, error = fetch_and_parse_feed()
    if error:
        return jsonify({'success': False, 'error': error}), 500
    return jsonify({'success': True, 'data': entries})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
