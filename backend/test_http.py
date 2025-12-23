import requests

try:
    r = requests.get("http://127.0.0.1:8080/api/health")
    print(f"Health check: {r.status_code} {r.text}")
    
    r = requests.get("http://127.0.0.1:8080/api/roads")
    print(f"Roads check: {r.status_code}")
except Exception as e:
    print(f"HTTP Test failed: {e}")
