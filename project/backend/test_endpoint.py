import requests, json

url = "http://localhost:8000/api/analyze"
data = {
    "studentName": "Arun",
    "examName": "Half Yearly",
    "subjects": []
}

files = [
    ('files', ('sample_marks.csv', open('d:/sridharan/project/sample_marks.csv', 'rb'), 'text/csv'))
]

response = requests.post(url, data={'payload': json.dumps(data)}, files=files)

print(f"Status Code: {response.status_code}")
try:
    print(json.dumps(response.json(), indent=2))
except:
    print(response.text)
