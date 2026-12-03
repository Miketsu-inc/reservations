package validate_test

import (
	"strings"
	"testing"

	. "github.com/miketsu-inc/reservations/backend/pkg/validate"
	"github.com/stretchr/testify/assert"
)

func TestMerchantNameToUrlName(t *testing.T) {
	assert := assert.New(t)

	testcases := []string{"lksgd*sdhf@hd#Kn8    88dlas", "áasdÜioű. --asdl7v 79(ÉÁ' asd) oav87pz", "Űő cxm,n76  jakl(*,.1)?"}
	results := []string{"lksgd-sdhf-hd-kn8-88dlas", "aasduiou-asdl7v-79-ea-asd-oav87pz", "uo-cxm-n76-jakl-1"}

	for i, s := range testcases {
		result, err := MerchantNameToUrlName(s)
		assert.Nil(err)

		assert.Equal(result, results[i])
	}

	_, err := MerchantNameToUrlName("*(^&)")
	assert.NotNil(err)

	_, err = MerchantNameToUrlName("Bob")
	assert.NotNil(err)

	_, err = MerchantNameToUrlName(strings.Repeat("a", 51))
	assert.NotNil(err)

	result, err := MerchantNameToUrlName("Bobs")
	assert.Nil(err)
	assert.Equal("bobs", result)

	result, err = MerchantNameToUrlName(strings.Repeat("a", 50))
	assert.Nil(err)
	assert.Equal(strings.Repeat("a", 50), result)
}
