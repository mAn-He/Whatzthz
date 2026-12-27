# 나무 이름 찾기

나무나 풀을 찍으면 이름을 알려주는 웹앱. 비상업용이다. **https://man-he.github.io/Whatzthz/**

처음 한 번 218MB를 받으면 그다음부터는 휴대폰 브라우저 안에서 계산한다. 사진은 휴대폰 밖으로 나가지 않는다.
결과는 틀릴 수 있다. 이 결과만 믿고 먹거나 약으로 쓰지 말 것.

- 식별 모델: [BioCLIP 2](https://huggingface.co/imageomics/bioclip-2)(MIT)를 4비트로 줄이고, iNaturalist 사진으로 분류층을 학습했다. 이 사진은 대부분 비상업 조건이다.
- 자료: [WCVP](https://powo.science.kew.org/)(CC BY), [큐 유용식물 목록](https://doi.org/10.5063/F1CV4G34)(CC BY 4.0), [국립수목원 분포정보](https://www.data.go.kr/data/15165394/fileData.do), [Wikidata](https://www.wikidata.org/)(CC0)
- 실행기: [ONNX Runtime Web](https://github.com/microsoft/onnxruntime)(MIT)
